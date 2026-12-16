from __future__ import annotations

import json
import tempfile
import time
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

from backend import job_store, main


class AdminConsoleStoreTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_db_path = job_store._DB_PATH
        self.original_login_users = list(job_store.settings.allowed_login_users)
        job_store.settings.allowed_login_users = [
            {"id": "admin", "username": "管理员", "display_name": "张运营", "role": "admin"},
            {"id": "designer", "username": "设计师", "display_name": "李设计", "role": "user"},
        ]
        job_store._DB_PATH = Path(self.temp_dir.name) / "admin-test.db"
        job_store.init_db()
        self.now = time.time()

        with job_store._connect() as conn:
            conn.executemany(
                "INSERT INTO users (id, username, username_key, created_at) VALUES (?, ?, ?, ?)",
                [
                    ("admin", "管理员", "admin", self.now - 10_000),
                    ("designer", "设计师", "designer", self.now - 9_000),
                ],
            )
            conn.executemany(
                """
                INSERT INTO ai_image_jobs
                  (id, user_id, status, model, prompt, size, error, progress, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    ("ai-done", "admin", "done", "gpt-image-2", "夏季鞋服海报", "auto", "", 100, self.now - 100),
                    ("ai-failed", "designer", "failed", "gpt-image-2", "产品主图", "1:1", "request timeout", 0, self.now - 200),
                    ("ai-stale", "designer", "processing", "gpt-image-2", "仍在处理", "auto", "", 42, self.now - 1_200),
                ],
            )
            conn.execute(
                """
                UPDATE ai_image_jobs
                SET provider = 'sub2api', resolution = '2K', reference_count = 2,
                    has_reference = 1,
                    request_meta_json = '{"manual_reference_count":1,"context_reference_count":1,"reference_names":["a.png","previous.png"]}',
                    original_prompt = '做一张鞋服海报',
                    resolved_prompt = '夏季鞋服海报，蓝色背景',
                    prompt_trace = '{"planner":"skill"}',
                    task_id = 'upstream-1',
                    image_url = '/ai-images/admin/result.png'
                WHERE id = 'ai-done'
                """
            )
            conn.execute(
                """
                INSERT INTO agent_images
                  (id, project_id, user_id, provider, model, prompt_json, image_url,
                   vlm_analysis_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "agent-done",
                    "project-1",
                    "designer",
                    "sub2api",
                    "gpt-image-2",
                    '{"positive_prompt":"Agent 鞋服海报"}',
                    "/ai-images/designer/agent.png",
                    '{"score":88}',
                    self.now - 90,
                ),
            )
            conn.execute(
                """
                INSERT INTO jobs
                  (id, user_id, status, request_json, progress_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "compose-done",
                    "admin",
                    "done",
                    '{"template_frame_id":"frame-12345678","slots":{"product_1":{}}}',
                    "[]",
                    self.now - 300,
                    self.now - 250,
                ),
            )
            conn.execute(
                """
                INSERT INTO special_jobs
                  (id, user_id, status, sku, request_json, progress_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "special-previous",
                    "admin",
                    "failed",
                    "ABAW023-6",
                    "{}",
                    "[]",
                    self.now - 25 * 3600,
                    self.now - 25 * 3600,
                ),
            )
            conn.executemany(
                """
                INSERT INTO operation_logs
                  (user_id, username, action, detail, payload, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                [
                    ("admin", "管理员", "compose", "", "", self.now - 60),
                    ("designer", "设计师", "ai_image", "", "", self.now - 80),
                ],
            )
            conn.commit()

    def tearDown(self) -> None:
        job_store._DB_PATH = self.original_db_path
        job_store.settings.allowed_login_users = self.original_login_users
        self.temp_dir.cleanup()

    def test_overview_summarizes_current_period_and_stale_tasks(self) -> None:
        with patch("backend.job_store.time.time", return_value=self.now):
            overview = job_store.load_admin_overview(24)

        self.assertEqual(overview["summary"]["total"], 5)
        self.assertEqual(overview["summary"]["done"], 3)
        self.assertEqual(overview["summary"]["failed"], 1)
        self.assertEqual(overview["summary"]["active"], 1)
        self.assertEqual(overview["summary"]["success_rate"], 75.0)
        self.assertEqual(overview["active_users"], 2)
        self.assertEqual(len(overview["series"]), 12)
        self.assertEqual(sum(item["ai_image"] for item in overview["series"]), 3)
        self.assertEqual(sum(item["agent_image"] for item in overview["series"]), 1)
        self.assertEqual(sum(item["compose"] for item in overview["series"]), 1)
        self.assertEqual(sum(item["special"] for item in overview["series"]), 0)
        self.assertEqual(len(overview["health_timeline"]), 72)
        self.assertIn(
            "degraded",
            {item["state"] for item in overview["health_timeline"]},
        )
        self.assertEqual([item["id"] for item in overview["stale_tasks"]], ["ai-stale"])
        self.assertEqual(overview["failure_reasons"][0]["key"], "timeout")
        self.assertEqual(overview["user_ranking"][0]["display_name"], "李设计")
        self.assertEqual(overview["user_ranking"][0]["image_count"], 3)

    def test_user_stopped_image_is_neither_failure_nor_in_success_rate(self) -> None:
        with job_store._connect() as conn:
            conn.execute(
                """
                INSERT INTO ai_image_jobs
                  (id, user_id, status, model, prompt, size, error, progress, created_at, request_meta_json)
                VALUES ('ai-stopped', 'designer', 'failed', 'gpt-image-2', '停止的任务', 'auto', '用户已停止', 0, ?,
                        '{"source":"agent2","recovery":{"phase":"cancelled","resuming":false}}')
                """,
                (self.now - 150,),
            )
        with patch("backend.job_store.time.time", return_value=self.now):
            overview = job_store.load_admin_overview(24)

        summary = overview["summary"]
        self.assertEqual((summary["total"], summary["done"], summary["failed"], summary["cancelled"]), (6, 3, 1, 1))
        self.assertEqual(summary["success_rate"], 75.0)
        self.assertEqual(sum(item["failed"] for item in overview["series"]), 1)
        self.assertEqual(sum(item["failed"] for item in overview["health_timeline"]), 1)
        self.assertNotIn("ai-stopped", {item["id"] for item in overview["recent_failures"]})
        self.assertEqual(sum(item["count"] for item in overview["failure_reasons"]), 1)

    def test_overview_supports_all_time_range(self) -> None:
        with patch("backend.job_store.time.time", return_value=self.now):
            overview = job_store.load_admin_overview(0)

        self.assertEqual(overview["range_hours"], 0)
        self.assertEqual(overview["summary"]["total"], 6)
        self.assertEqual(overview["summary"]["failed"], 2)
        self.assertIsNone(overview["summary"]["volume_change"])
        self.assertEqual(
            next(item for item in overview["breakdown"] if item["type"] == "special")["total"],
            1,
        )
        self.assertEqual(sum(item["total"] for item in overview["series"]), 6)

    def test_agent_mode_counted_per_request_and_by_source(self) -> None:
        from backend.agent2 import store as agent2_store
        from backend.models import SpecialComposeJob, SpecialComposeRequest

        agent2_store.init_tables()
        with job_store._connect() as conn:
            conn.executemany(
                "INSERT INTO ai_image_jobs (id, user_id, status, model, prompt, size, progress, created_at, request_meta_json)"
                " VALUES (?, ?, ?, 'gpt-image-2.5', '跑鞋', '3:4', 100, ?, ?)",
                [("agent-ai-1", "designer", "done", self.now - 50, '{"source":"agent2","session_id":"s1"}'),
                 ("agent-ai-2", "designer", "failed", self.now - 40, '{"source":"agent2","session_id":"s1"}')],
            )
            conn.executemany(
                "INSERT INTO agent2_turns (id, session_id, user_id, status, started_at) VALUES (?, ?, ?, ?, ?)",
                [("t1", "s1", "designer", "done", self.now - 60), ("t2", "s1", "designer", "failed", self.now - 45),
                 ("t3", "s2", "admin", "cancelled", self.now - 30), ("t-old", "s0", "admin", "done", self.now - 30 * 86400)],
            )
        request = SpecialComposeRequest(file_id="f", page_id="p", frame_ids=["a"], sku="ABAW1", fields={})
        job = SpecialComposeJob(id="agent-special", user_id="designer", request=request,
                                created_at=self.now - 20, source="agent2")
        job_store.save_special_job(job)
        # 恢复时重建的任务对象没有来源，再保存也不能清掉
        job_store.save_special_job(job.model_copy(update={"source": ""}))

        with patch("backend.job_store.time.time", return_value=self.now):
            overview = job_store.load_admin_overview(24)
        # 产出层：每次生图、特殊品都是一个任务，计入总量，并标出其中来自 Agent 的数量
        self.assertEqual(overview["summary"]["total"], 8)
        breakdown = {item["type"]: item for item in overview["breakdown"]}
        self.assertEqual((breakdown["ai_image"]["total"], breakdown["ai_image"]["agent"]), (5, 2))
        self.assertEqual((breakdown["special"]["total"], breakdown["special"]["agent"]), (1, 1))
        # 使用层：会话、轮次只统计时间范围内的
        self.assertEqual(overview["agent"], {
            "sessions": 2, "turns": 3, "failed_turns": 1, "cancelled_turns": 1, "users": 2,
            "images": 2, "images_done": 1, "special": 1, "images_per_turn": 0.3})

        agent_tasks, total = job_store.load_admin_tasks(source="agent")
        self.assertEqual(total, 3)
        self.assertEqual({t["id"] for t in agent_tasks}, {"agent-ai-1", "agent-ai-2", "agent-special"})
        self.assertTrue(all(t["source"] == "agent" for t in agent_tasks))
        normal, _ = job_store.load_admin_tasks(source="normal")
        self.assertFalse({t["id"] for t in normal} & {"agent-ai-1", "agent-special"})
        with (
            patch.object(main, "_current_user", return_value={"id": "admin", "role": "admin"}),
            patch.object(main, "_is_admin", return_value=True),
            self.assertRaises(HTTPException) as raised,
        ):
            main.admin_tasks(object(), source="bogus")
        self.assertEqual(raised.exception.status_code, 400)

    def test_task_list_filters_and_formats_compose_summary(self) -> None:
        failed, failed_total = job_store.load_admin_tasks(status="failed")
        self.assertEqual(failed_total, 2)
        self.assertEqual({item["id"] for item in failed}, {"ai-failed", "special-previous"})

        images, image_total = job_store.load_admin_tasks(
            task_type="ai_image",
            user_id="designer",
            search="产品主图",
        )
        self.assertEqual(image_total, 1)
        self.assertEqual(images[0]["id"], "ai-failed")
        self.assertEqual(images[0]["username"], "设计师")
        self.assertEqual(images[0]["display_name"], "李设计")

        by_username, username_total = job_store.load_admin_tasks(search="设计师")
        self.assertEqual(username_total, 3)
        self.assertEqual({item["id"] for item in by_username}, {"ai-failed", "ai-stale", "agent-done"})

        compose, compose_total = job_store.load_admin_tasks(task_type="compose")
        self.assertEqual(compose_total, 1)
        self.assertIn("1 个槽位", compose[0]["summary"])
        self.assertIn("frame-12", compose[0]["summary"])

        referenced, referenced_total = job_store.load_admin_tasks(
            task_type="ai_image",
            provider="sub2api",
            reference="yes",
        )
        self.assertEqual(referenced_total, 1)
        self.assertEqual(referenced[0]["reference_count"], 2)

    def test_task_detail_returns_persisted_diagnostics(self) -> None:
        detail = job_store.load_admin_task_detail("ai_image", "ai-done")
        self.assertIsNotNone(detail)
        self.assertEqual(detail["provider"], "sub2api")
        self.assertEqual(detail["request"]["reference_count"], 2)
        self.assertEqual(detail["request"]["manual_reference_count"], 1)
        self.assertEqual(detail["prompts"]["original"], "做一张鞋服海报")
        self.assertEqual(detail["prompts"]["resolved"], "夏季鞋服海报，蓝色背景")
        self.assertEqual(detail["prompts"]["trace"]["planner"], "skill")
        self.assertEqual(detail["result"]["upstream_task_id"], "upstream-1")

        compose = job_store.load_admin_task_detail("compose", "compose-done")
        self.assertEqual(compose["slot_count"], 1)
        self.assertEqual(compose["request"]["template_frame_id"], "frame-12345678")

        agent = job_store.load_admin_task_detail("agent_image", "agent-done")
        self.assertEqual(agent["request"]["provider"], "sub2api")
        self.assertEqual(agent["prompts"]["resolved"]["positive_prompt"], "Agent 鞋服海报")

    def test_progress_update_preserves_initial_request_snapshot(self) -> None:
        created_at = self.now - 30
        job_store.save_ai_image_job(
            job_id="persist-meta",
            user_id="admin",
            status="processing",
            model="gpt-image-2",
            provider="sub2api",
            prompt="海报",
            size="3:4",
            resolution="4K",
            has_reference=True,
            reference_count=3,
            request_meta={"batch_count": 2},
            created_at=created_at,
        )
        job_store.save_ai_image_job(
            job_id="persist-meta",
            user_id="admin",
            status="processing",
            model="gpt-image-2",
            prompt="海报",
            size="3:4",
            has_reference=True,
            progress=50,
            created_at=created_at,
        )
        detail = job_store.load_admin_task_detail("ai_image", "persist-meta")
        self.assertEqual(detail["provider"], "sub2api")
        self.assertEqual(detail["resolution"], "4K")
        self.assertEqual(detail["reference_count"], 3)
        self.assertEqual(detail["request"]["batch_count"], 2)

    def test_stale_alert_acknowledgement_persists_until_task_set_changes(self) -> None:
        with patch("backend.job_store.time.time", return_value=self.now):
            first = job_store.load_admin_overview(24)
        self.assertFalse(first["stale_alert_acknowledged"])
        self.assertTrue(first["stale_alert_key"])

        job_store.acknowledge_admin_alert("stale_tasks", first["stale_alert_key"], "admin")
        with patch("backend.job_store.time.time", return_value=self.now):
            acknowledged = job_store.load_admin_overview(24)
        self.assertTrue(acknowledged["stale_alert_acknowledged"])
        self.assertEqual(acknowledged["stale_alert_acknowledgement"]["acknowledged_by"], "admin")

        with job_store._connect() as conn:
            conn.execute(
                """
                INSERT INTO ai_image_jobs
                  (id, user_id, status, model, prompt, size, error, progress, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "ai-new-stale",
                    "admin",
                    "processing",
                    "gpt-image-2",
                    "新异常任务",
                    "auto",
                    "",
                    12,
                    self.now - 1_400,
                ),
            )
            conn.commit()

        with patch("backend.job_store.time.time", return_value=self.now):
            changed = job_store.load_admin_overview(24)
        self.assertFalse(changed["stale_alert_acknowledged"])
        self.assertNotEqual(changed["stale_alert_key"], first["stale_alert_key"])

    def test_service_probe_slot_is_unique_and_result_is_persisted(self) -> None:
        slot = "2026-07-28T09:00+0800"
        self.assertTrue(job_store.claim_service_probe("sub2api", slot))
        self.assertFalse(job_store.claim_service_probe("sub2api", slot))
        job_store.complete_service_probe(
            "sub2api",
            slot,
            status="done",
            latency_ms=1234,
            result={
                "model": "gpt-image-2",
                "image_url": "/ai-images/_service-monitor/probe.png",
            },
        )
        latest = job_store.load_latest_service_probe("sub2api")
        self.assertIsNotNone(latest)
        self.assertEqual(latest["status"], "done")
        self.assertEqual(latest["latency_ms"], 1234)
        self.assertEqual(latest["result"]["model"], "gpt-image-2")
        completed = job_store.load_latest_completed_service_probe("sub2api")
        self.assertEqual(completed["scheduled_slot"], slot)

        running_slot = "2026-07-28T10:00+0800"
        self.assertTrue(job_store.claim_service_probe("sub2api", running_slot))
        self.assertEqual(job_store.load_latest_service_probe("sub2api")["status"], "running")
        self.assertEqual(
            job_store.load_latest_completed_service_probe("sub2api")["scheduled_slot"],
            slot,
        )
        history = job_store.load_service_probes("sub2api", limit=48)
        self.assertEqual([item["scheduled_slot"] for item in history], [running_slot, slot])
        self.assertEqual(history[1]["result"]["image_url"], "/ai-images/_service-monitor/probe.png")
        expired_urls = job_store.prune_service_probes("sub2api", self.now + 1)
        self.assertEqual(expired_urls, ["/ai-images/_service-monitor/probe.png"])
        self.assertEqual(job_store.load_service_probes("sub2api"), [])

    def test_load_admin_tasks_bfl_provider(self) -> None:
        created_at = self.now - 60
        job_store.save_ai_image_job(
            job_id="ai-bfl-outpaint",
            user_id="designer",
            status="done",
            model="flux-outpaint",
            provider="bfl",
            prompt="扩图",
            size="1024x1024",
            created_at=created_at,
        )
        tasks_bfl, total_bfl = job_store.load_admin_tasks(provider="bfl")
        self.assertEqual(total_bfl, 1)
        self.assertEqual(tasks_bfl[0]["id"], "ai-bfl-outpaint")

        tasks_blf, total_blf = job_store.load_admin_tasks(provider="blf")
        self.assertEqual(total_blf, 1)
        self.assertEqual(tasks_blf[0]["id"], "ai-bfl-outpaint")

    def test_user_ranking_includes_all_users_beyond_five(self) -> None:
        with job_store._connect() as conn:
            for i in range(1, 8):
                uid = f"user_rank_{i}"
                conn.execute(
                    "INSERT INTO users (id, username, username_key, created_at) VALUES (?, ?, ?, ?)",
                    (uid, f"user{i}", f"user{i}", self.now - 1000),
                )
                conn.execute(
                    """
                    INSERT INTO ai_image_jobs (id, user_id, status, model, prompt, size, created_at)
                    VALUES (?, ?, 'done', 'gpt-image-2', 'test', '1024x1024', ?)
                    """,
                    (f"rank-job-{i}", uid, self.now - 100),
                )
            conn.commit()

        with patch("backend.job_store.time.time", return_value=self.now):
            overview = job_store.load_admin_overview(24)

        self.assertGreaterEqual(len(overview["user_ranking"]), 7)

    def test_inspiration_writes_commit_before_connection_closes(self) -> None:
        post_id = "inspiration-commit"
        self.assertTrue(
            job_store.create_inspiration_post(
                post_id=post_id,
                job_id="inspiration-job",
                user_id="admin",
                image_url="/ai-images/admin/source.png",
                thumb_url="",
                prompt="发布测试",
                model="gpt-image-2",
                size="1:1",
                resolution="1K",
                has_ref=False,
                image_width=1024,
                image_height=1024,
                created_at=self.now,
            )
        )
        self.assertIsNotNone(job_store.get_inspiration_post(post_id))

        job_store.update_inspiration_thumb_url(post_id, "/thumbs/source.webp")
        job_store.update_inspiration_dimensions(post_id, 800, 1200)
        job_store.update_inspiration_vlm(post_id, "反推提示词", "图片描述")
        updated = job_store.get_inspiration_post(post_id)
        self.assertEqual(updated["thumb_url"], "/thumbs/source.webp")
        self.assertEqual((updated["image_width"], updated["image_height"]), (800, 1200))
        self.assertEqual(updated["vlm_prompt"], "反推提示词")
        self.assertEqual(updated["vlm_description"], "图片描述")

        self.assertTrue(job_store.set_inspiration_favorite(post_id, "designer", True))
        self.assertTrue(job_store.is_inspiration_favorited(post_id, "designer"))
        self.assertTrue(job_store.set_inspiration_favorite(post_id, "designer", False))
        self.assertFalse(job_store.is_inspiration_favorited(post_id, "designer"))

    def test_test_user_isolation_and_exclusion(self) -> None:
        """验证标记为 is_test: True 的测试账号发起的任务和操作不计入后台管理和统计"""
        job_store.settings.allowed_login_users = [
            {"id": "admin", "username": "管理员", "display_name": "张运营", "role": "admin"},
            {"id": "designer", "username": "设计师", "display_name": "李设计", "role": "user"},
            {"id": "test_bot", "username": "测试账号", "display_name": "自动化测试", "role": "user", "is_test": True},
        ]
        self.assertIn("test_bot", job_store.settings.get_test_user_ids())

        # 模拟已有配置中存在测试账号的真实场景，调用 init_db() 触发自动全量同步持久化
        job_store.init_db()
        self.assertIn("test_bot", job_store._test_user_ids_set())

        # 模拟测试账号产生任务与日志
        with job_store._connect() as conn:
            conn.execute(
                """
                INSERT INTO ai_image_jobs
                  (id, user_id, status, model, prompt, size, error, progress, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                ("ai-test-user", "test_bot", "done", "gpt-image-2", "测试图", "auto", "", 100, self.now - 50),
            )
            conn.execute(
                """
                INSERT INTO jobs
                  (id, user_id, status, request_json, result_path, error, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                ("compose-test-user", "test_bot", "done", "{}", "/out/test.png", "", self.now - 50, self.now - 50),
            )

        job_store.log_operation(user_id="test_bot", username="测试账号", action="ai_image", detail="测试账号生图")

        # 1. 验证后台基础统计已排除 test_bot
        stats = job_store.load_admin_stats()
        self.assertEqual(stats["users"], 2)  # admin + designer，不含 test_bot

        # 2. 验证后台 overview 已排除 test_bot 任务
        overview = job_store.load_admin_overview(24)
        for task in overview.get("recent_failures", []):
            self.assertNotEqual(task.get("user_id"), "test_bot")

        # 3. 验证 load_admin_tasks 默认不包含 test_bot 任务，但显式指定 user_id 时可查出
        tasks, total = job_store.load_admin_tasks()
        task_user_ids = [t["user_id"] for t in tasks]
        self.assertNotIn("test_bot", task_user_ids)

        test_tasks, _ = job_store.load_admin_tasks(user_id="test_bot")
        self.assertEqual(len(test_tasks), 2)

        # 4. 验证管理员可以显式查看特定测试任务的快照详情 (P2 修复验证)
        detail = job_store.load_admin_task_detail("ai_image", "ai-test-user")
        self.assertIsNotNone(detail)
        self.assertEqual(detail["id"], "ai-test-user")

        # 5. 验证操作日志默认不包含 test_bot 的日志
        logs = job_store.load_operation_logs()
        log_users = [l["user_id"] for l in logs]
        self.assertNotIn("test_bot", log_users)

        # 6. 生命周期的后置验证 (P1 修复验证)：从 allowed_login_users 中删除该测试账号
        job_store.settings.allowed_login_users = [
            {"id": "admin", "username": "管理员", "display_name": "张运营", "role": "admin"},
            {"id": "designer", "username": "设计师", "display_name": "李设计", "role": "user"},
        ]
        # 即使删除后，DB users 表中已记录 is_test = 1，其历史数据依然不能恢复污染正式统计
        stats_after_delete = job_store.load_admin_stats()
        self.assertEqual(stats_after_delete["users"], 2)
        tasks_after_delete, _ = job_store.load_admin_tasks()
        self.assertNotIn("test_bot", [t["user_id"] for t in tasks_after_delete])

    def test_admin_create_user_syncs_test_status(self) -> None:
        body = {
            "username": "route_test_user",
            "display_name": "路由测试",
            "role": "user",
            "password": "temporary-password",
            "is_test": True,
        }
        with (
            patch("backend.main._current_user", return_value={"id": "admin", "role": "admin"}),
            patch.object(main.settings, "save_login_users") as save_users,
            patch("backend.main.hash_password", return_value="hashed-password"),
            patch("backend.main.sync_user_test_status") as sync_test_status,
        ):
            result = main.admin_create_user(object(), body)

        self.assertEqual(result["user"]["id"], "route_test_user")
        save_users.assert_called_once()
        sync_test_status.assert_called_once_with("route_test_user", True)


class AdminReferenceImagesTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.output = Path(self.temp.name)
        patcher = patch.object(main.settings, "output_path", self.output)
        patcher.start()
        self.addCleanup(patcher.stop)

    def detail(self, meta):
        return {"id": "retry-job", "user_id": "designer", "has_reference": True, "request": meta}

    def test_admin_endpoint_exposes_originals_and_context_without_duplicates(self):
        refs = [{"url": "/ai-images/designer/refs/batch/ref_00.png", "name": "商品.png", "type": "manual"},
                {"url": "/ai-images/designer/previous.png", "type": "context"}]
        detail = self.detail({"reference_images": refs, "context_reference_url": refs[1]["url"],
                              "reference_previews": ["/thumbnail.png"]})
        with (
            patch.object(main, "_current_user", return_value={"id": "admin", "role": "admin"}),
            patch.object(main, "load_admin_task_detail", return_value=detail),
        ):
            result = main.admin_task_detail(object(), "ai_image", "retry-job")
        self.assertEqual(result["task"]["request"]["reference_images"], refs)
        # Returned data remains serializable in the HTTP response.
        json.dumps(result)

    def test_legacy_batch_and_retry_use_shared_reference_directory(self):
        ref_dir = self.output / "ai-images/designer/refs/shared-batch"
        ref_dir.mkdir(parents=True)
        for name in ("ref_01.jpg", "ref_00.png", "unrelated.png"):
            (ref_dir / name).write_bytes(b"test")
        refs = main._admin_reference_images(self.detail({
            "reference_storage_job_id": "shared-batch", "manual_reference_count": 1,
            "reference_names": ["上衣.png", "previous.jpg"],
        }))
        self.assertEqual([r["name"] for r in refs], ["上衣.png", "previous.jpg"])
        self.assertEqual([r["type"] for r in refs], ["manual", "context"])
        self.assertEqual(refs[0]["url"], "/ai-images/designer/refs/shared-batch/ref_00.png")
        self.assertNotIn(str(self.output), json.dumps(refs))

    def test_legacy_job_id_preview_and_missing_files(self):
        ref_dir = self.output / "ai-images/designer/refs/retry-job"
        ref_dir.mkdir(parents=True)
        (ref_dir / "ref_00.webp").write_bytes(b"test")
        self.assertEqual(main._admin_reference_images(self.detail({}))[0]["url"],
                         "/ai-images/designer/refs/retry-job/ref_00.webp")
        detail = self.detail({"reference_storage_job_id": "missing",
                              "reference_previews": ["data:image/png;base64,AAAA", "javascript:alert(1)",
                                                     "/legacy.png", "/legacy.png"]})
        self.assertEqual([r["url"] for r in main._admin_reference_images(detail)], ["/legacy.png"])
        detail["request"]["reference_previews"] = []
        self.assertEqual(main._admin_reference_images(detail), [])
        detail["request"].update(reference_previews=["/manual.png"], context_reference_url="/context.png")
        self.assertEqual([r["url"] for r in main._admin_reference_images(detail)],
                         ["/manual.png", "/context.png"])
        refs = main._admin_reference_images(self.detail({"manual_reference_count": 0}))
        self.assertEqual(refs[0]["type"], "context")

    def test_outpainting_source_and_invalid_storage_directory(self):
        ref_dir = self.output / "ai-images/designer/refs/shared-batch"
        ref_dir.mkdir(parents=True)
        (ref_dir / "ref_00.png").write_bytes(b"test")
        detail = self.detail({"reference_storage_job_id": "../refs/shared-batch"})
        self.assertEqual(main._admin_reference_images(detail), [])
        detail["request"].update(operation="outpainting", source_snapshot_url="/source.png")
        self.assertEqual(main._admin_reference_images(detail)[0]["type"], "outpainting_source")

    def test_non_admin_cannot_read_task_references(self):
        with (
            patch.object(main, "_current_user", return_value={"id": "designer", "role": "user"}),
            patch.object(main, "load_admin_task_detail") as loader,
            self.assertRaises(HTTPException) as raised,
        ):
            main.admin_task_detail(object(), "ai_image", "retry-job")
        self.assertEqual(raised.exception.status_code, 403)
        loader.assert_not_called()


if __name__ == "__main__":
    unittest.main()


class AdminSkillUsageTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_db_path = job_store._DB_PATH
        self.original_login_users = list(job_store.settings.allowed_login_users)
        job_store.settings.allowed_login_users = []
        job_store._DB_PATH = Path(self.temp_dir.name) / "skill-usage.db"
        job_store.init_db()
        now = time.time()
        with job_store._connect() as conn:
            conn.executemany(
                """
                INSERT INTO ai_image_jobs
                  (id, user_id, status, model, prompt, size, progress, created_at, request_meta_json)
                VALUES (?, ?, ?, 'gpt-image-2', 'p', 'auto', 0, ?, ?)
                """,
                [
                    ("s1", "alice", "done", now - 30, '{"skill": "poster-main"}'),
                    ("s2", "alice", "failed", now - 20, '{"skill": "poster-main"}'),
                    ("s3", "bob", "done", now - 10, '{"skill": "poster-main"}'),
                    ("s4", "alice", "done", now - 5, '{"skill": ""}'),
                    ("s5", "alice", "done", now, "not json"),
                ],
            )

    def tearDown(self) -> None:
        job_store._DB_PATH = self.original_db_path
        job_store.settings.allowed_login_users = self.original_login_users
        self.temp_dir.cleanup()

    def test_usage_stats_group_by_user_and_skill(self) -> None:
        stats = job_store.load_skill_usage_stats()
        self.assertEqual(set(stats), {("alice", "poster-main"), ("bob", "poster-main")})
        self.assertEqual(stats[("alice", "poster-main")]["total"], 2)
        self.assertEqual(stats[("alice", "poster-main")]["failed"], 1)

    def test_user_stopped_skill_job_is_not_counted_as_failed(self) -> None:
        with job_store._connect() as conn:
            conn.execute(
                """
                INSERT INTO ai_image_jobs
                  (id, user_id, status, model, prompt, size, progress, created_at, request_meta_json)
                VALUES ('s6', 'bob', 'failed', 'gpt-image-2', 'p', 'auto', 0, ?,
                        '{"skill": "poster-main", "recovery": {"phase": "cancelled"}}')
                """,
                (time.time(),),
            )
        usage = job_store.load_skill_usage_stats()[("bob", "poster-main")]
        self.assertEqual((usage["total"], usage["failed"]), (2, 0))

    def test_usage_counts_each_interaction_including_agent_turns(self) -> None:
        from backend.agent2 import store as agent2_store

        agent2_store.init_tables()
        now = time.time()
        with job_store._connect() as conn:
            # 一次提交批量出 3 张，只算一次交互
            conn.executemany(
                """
                INSERT INTO ai_image_jobs
                  (id, user_id, status, model, prompt, size, progress, created_at, request_meta_json)
                VALUES (?, 'carol', ?, 'gpt-image-2.6', 'p', 'auto', 0, ?, ?)
                """,
                [(f"b{i}", "failed" if i else "done", now - 100, '{"skill": "kids", "batch_id": "batch1"}')
                 for i in range(3)],
            )
            conn.executemany(
                "INSERT INTO agent2_turns (id, session_id, user_id, status, user_input, started_at) VALUES (?, 's', 'carol', ?, '', ?)",
                [("t1", "done", now - 50), ("t2", "failed", now - 40), ("t3", "done", now - 30), ("t4", "done", now - 20)],
            )
            conn.executemany(
                "INSERT INTO agent2_tool_calls (id, turn_id, tool, args_json, status, created_at) VALUES (?, ?, ?, ?, 'done', ?)",
                [
                    # 同一轮里加载、读文件、读参考图只算一次
                    ("c1", "t1", "load_skill", '{"name": "kids"}', now - 50),
                    ("c2", "t1", "read_skill_file", '{"name": "kids", "path": "a.md"}', now - 49),
                    ("c3", "t1", "use_skill_image", '{"name": "kids", "path": "a.png"}', now - 48),
                    ("c4", "t2", "load_skill", '{"name": "kids"}', now - 40),
                    ("c5", "t4", "generate_image", '{"images": []}', now - 20),
                ],
            )
            conn.executemany(
                "INSERT INTO agent2_events (session_id, turn_id, seq, type, payload_json, created_at) VALUES ('s', ?, ?, 'turn.started', ?, ?)",
                [
                    ("t1", 1, '{"text": "x", "skill": "kids"}', now - 50),
                    # 用户选了技能但 Agent 没重新加载，也算一次
                    ("t3", 2, '{"text": "x", "skill": "kids"}', now - 30),
                    ("t4", 3, '{"text": "x"}', now - 20),
                ],
            )
            conn.commit()
        usage = job_store.load_skill_usage_stats()[("carol", "kids")]
        self.assertEqual(usage["total"], 4)  # 批量提交 1 + Agent 轮次 t1、t2、t3
        self.assertEqual(usage["failed"], 1)  # 只有 t2 失败；批量里有成功的不算失败
        self.assertAlmostEqual(usage["last_used_at"], now - 30)

    def test_admin_tasks_filter_by_skill_and_user(self) -> None:
        tasks, total = job_store.load_admin_tasks(skill="poster-main", user_id="alice")
        self.assertEqual(total, 2)
        self.assertEqual(sorted(task["id"] for task in tasks), ["s1", "s2"])


class AdminOverviewCalendarRangeTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_db_path = job_store._DB_PATH
        self.original_login_users = list(job_store.settings.allowed_login_users)
        job_store.settings.allowed_login_users = []
        job_store._DB_PATH = Path(self.temp_dir.name) / "calendar.db"
        job_store.init_db()
        self.today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        self.now = (self.today + timedelta(hours=10)).timestamp()
        rows = [
            ("today-early", self.today + timedelta(minutes=30)),
            ("yesterday-late", self.today - timedelta(hours=1)),
            ("yesterday-morning", self.today - timedelta(hours=19)),
            ("six-days-ago", self.today - timedelta(days=6) + timedelta(hours=1)),
            ("seven-days-ago", self.today - timedelta(days=7) + timedelta(hours=1)),
        ]
        with job_store._connect() as conn:
            conn.executemany(
                """
                INSERT INTO ai_image_jobs (id, user_id, status, model, prompt, size, progress, created_at)
                VALUES (?, 'u1', 'done', 'gpt-image-2', 'p', 'auto', 100, ?)
                """,
                [(task_id, at.timestamp()) for task_id, at in rows],
            )

    def tearDown(self) -> None:
        job_store._DB_PATH = self.original_db_path
        job_store.settings.allowed_login_users = self.original_login_users
        self.temp_dir.cleanup()

    def _overview(self, hours: int) -> dict:
        with patch("backend.job_store.time.time", return_value=self.now):
            return job_store.load_admin_overview(hours)

    def test_today_starts_at_midnight_and_compares_same_period_yesterday(self) -> None:
        overview = self._overview(24)
        # 昨天 23:00 的任务距此刻不足 24 小时，但不属于“今天”
        self.assertEqual(overview["summary"]["total"], 1)
        # 上一周期是昨天 0 点到昨天 10 点：只含昨天 05:00 那条
        self.assertEqual(overview["previous_summary"]["total"], 1)
        self.assertEqual(overview["series"][0]["timestamp"], self.today.timestamp())
        self.assertEqual(len(overview["series"]), 12)

    def test_seven_days_includes_today_and_previous_six_calendar_days(self) -> None:
        overview = self._overview(168)
        self.assertEqual(overview["summary"]["total"], 4)
        self.assertEqual(len(overview["series"]), 7)
        self.assertEqual(overview["series"][0]["timestamp"], (self.today - timedelta(days=6)).timestamp())


class AdminPsExpandTasksTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_db_path = job_store._DB_PATH
        self.original_login_users = list(job_store.settings.allowed_login_users)
        job_store.settings.allowed_login_users = [
            {"id": "admin", "username": "管理员", "display_name": "张运营", "role": "admin"},
        ]
        job_store._DB_PATH = Path(self.temp_dir.name) / "ps-expand-admin.db"
        job_store.init_db()
        self.now = time.time()

        # 写入已同步到 ps_expand_stats_records 的业务任务、失败任务、探测任务和测试任务
        job_store.upsert_ps_expand_stats_records(
            [
                {
                    "task_id": "exp_biz_ok",
                    "status": "succeeded",
                    "record_kind": "business",
                    "client_id": "mac-designer:alice",
                    "client_request_id": "req-ok-1",
                    "worker_id": "worker-ps-01",
                    "source_width": 1000,
                    "source_height": 1000,
                    "target_width": 1500,
                    "target_height": 1000,
                    "requested_variants": 3,
                    "outputs_count": 3,
                    "variants_complete": True,
                    "duration_ms": 18500,
                    "created_ts": self.now - 120,
                    "finished_ts": self.now - 101.5,
                    "updated_ts": self.now - 101.5,
                },
                {
                    "task_id": "exp_biz_fail",
                    "status": "timeout",
                    "record_kind": "business",
                    "client_id": "win-designer:bob",
                    "client_request_id": "req-fail-1",
                    "worker_id": "worker-ps-01",
                    "source_width": 800,
                    "source_height": 1200,
                    "target_width": 1200,
                    "target_height": 1200,
                    "requested_variants": 3,
                    "outputs_count": 0,
                    "variants_complete": False,
                    "variant_warning": "部分变体未生成",
                    "duration_ms": 90000,
                    "error_code": "PS_TIMEOUT",
                    "error_message": "Photoshop 执行超时",
                    "created_ts": self.now - 60,
                    "finished_ts": self.now - 30,
                    "updated_ts": self.now - 30,
                },
                {
                    "task_id": "exp_probe_1",
                    "status": "succeeded",
                    "record_kind": "probe",
                    "client_id": "probe-monitor",
                    "created_ts": self.now - 50,
                    "updated_ts": self.now - 45,
                },
                {
                    "task_id": "exp_test_1",
                    "status": "succeeded",
                    "record_kind": "test",
                    "client_id": "pytest-runner",
                    "created_ts": self.now - 40,
                    "updated_ts": self.now - 35,
                },
            ]
        )

    def tearDown(self) -> None:
        job_store._DB_PATH = self.original_db_path
        job_store.settings.allowed_login_users = self.original_login_users
        self.temp_dir.cleanup()

    def test_ps_expand_business_tasks_appear_in_admin_task_center(self) -> None:
        tasks, total = job_store.load_admin_tasks(task_type="ps_expand")
        self.assertEqual(total, 2)
        self.assertEqual([t["id"] for t in tasks], ["exp_biz_fail", "exp_biz_ok"])

        ok_item = next(t for t in tasks if t["id"] == "exp_biz_ok")
        self.assertEqual(ok_item["status"], "done")
        self.assertEqual(ok_item["provider"], "ps_expand")
        self.assertEqual(ok_item["progress"], 100)
        self.assertIn("1000×1000 → 1500×1000", ok_item["summary"])
        self.assertIn("3/3 张", ok_item["summary"])

        fail_item = next(t for t in tasks if t["id"] == "exp_biz_fail")
        self.assertEqual(fail_item["status"], "failed")
        self.assertIn("[PS_TIMEOUT]", fail_item["error"])

        # 按 provider 与状态筛选
        done_tasks, done_total = job_store.load_admin_tasks(provider="ps_expand", status="done")
        self.assertEqual(done_total, 1)
        self.assertEqual(done_tasks[0]["id"], "exp_biz_ok")

        # 按关键词搜索尺寸/用户/错误码
        searched, search_total = job_store.load_admin_tasks(search="PS_TIMEOUT")
        self.assertEqual(search_total, 1)
        self.assertEqual(searched[0]["id"], "exp_biz_fail")

    def test_local_unsynced_expand_tasks_are_merged_and_deduplicated(self) -> None:
        with job_store._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS expand_tasks (
                    task_id TEXT PRIMARY KEY,
                    status TEXT NOT NULL,
                    stage TEXT DEFAULT '',
                    client_id TEXT DEFAULT '',
                    client_request_id TEXT DEFAULT '',
                    worker_id TEXT DEFAULT '',
                    input_filename TEXT NOT NULL,
                    spec_json TEXT NOT NULL,
                    outputs_json TEXT DEFAULT '[]',
                    requested_variants INTEGER DEFAULT 3,
                    variants_complete INTEGER DEFAULT 1,
                    variant_warning TEXT DEFAULT '',
                    error_code TEXT,
                    error_message TEXT,
                    duration_ms INTEGER,
                    created_at TEXT NOT NULL,
                    started_at REAL,
                    finished_at TEXT,
                    updated_ts REAL NOT NULL
                )
                """
            )
            now_iso = datetime.now().astimezone().isoformat(timespec="seconds")
            conn.executemany(
                """
                INSERT INTO expand_tasks (
                    task_id, status, stage, client_id, client_request_id, worker_id,
                    input_filename, spec_json, outputs_json, requested_variants,
                    created_at, updated_ts
                ) VALUES (?, ?, ?, ?, ?, ?, 'in.png', ?, '[]', 3, ?, ?)
                """,
                [
                    # 已在 ps_expand_stats_records 中的重复记录，不应重复出现
                    (
                        "exp_biz_ok",
                        "succeeded",
                        "done",
                        "mac-designer:alice",
                        "req-ok-1",
                        "worker-ps-01",
                        '{"source_width": 1000, "source_height": 1000, "target_width": 1500, "target_height": 1000}',
                        now_iso,
                        self.now - 101.5,
                    ),
                    # 尚未同步的进行中业务任务
                    (
                        "exp_local_running",
                        "processing",
                        "generating",
                        "mac-designer:carol",
                        "req-run-1",
                        "worker-ps-02",
                        '{"source_width": 900, "source_height": 900, "target_width": 1200, "target_height": 900}',
                        now_iso,
                        self.now,
                    ),
                    # 本地探测任务不应进入业务任务中心
                    (
                        "exp_local_probe",
                        "processing",
                        "generating",
                        "health-probe",
                        "probe-1",
                        "worker-ps-02",
                        '{"source_width": 512, "source_height": 512, "target_width": 768, "target_height": 512}',
                        now_iso,
                        self.now,
                    ),
                ],
            )
            conn.commit()

        tasks, total = job_store.load_admin_tasks(task_type="ps_expand")
        self.assertEqual(total, 3)
        self.assertEqual(
            {t["id"] for t in tasks},
            {"exp_biz_ok", "exp_biz_fail", "exp_local_running"},
        )
        active_tasks, active_total = job_store.load_admin_tasks(task_type="ps_expand", status="active")
        self.assertEqual(active_total, 1)
        self.assertEqual(active_tasks[0]["id"], "exp_local_running")
        self.assertEqual(active_tasks[0]["status"], "processing")
        self.assertEqual(active_tasks[0]["progress"], 50)

        local_detail = job_store.load_admin_task_detail("ps_expand", "exp_local_running")
        self.assertIsNotNone(local_detail)
        self.assertEqual(local_detail["status"], "processing")
        self.assertEqual(local_detail["request"]["worker_id"], "worker-ps-02")

    def test_admin_endpoints_accept_ps_expand_type(self) -> None:
        with patch.object(main, "_current_user", return_value={"id": "admin", "role": "admin"}):
            listed = main.admin_tasks(object(), task_type="ps_expand")
            self.assertEqual(listed["total"], 2)

            detail_resp = main.admin_task_detail(object(), "ps_expand", "exp_biz_fail")
            task = detail_resp["task"]
            self.assertEqual(task["id"], "exp_biz_fail")
            self.assertEqual(task["task_type"], "ps_expand")
            self.assertEqual(task["status"], "failed")
            self.assertEqual(task["raw_status"], "timeout")
            self.assertEqual(task["duration_ms"], 90000)
            self.assertEqual(task["result"]["worker_id"], "worker-ps-01")
            self.assertEqual(task["result"]["variant_warning"], "部分变体未生成")
            json.dumps(detail_resp)

    def test_cancelled_ps_expand_preserves_cancelled_status(self) -> None:
        job_store.upsert_ps_expand_stats_records(
            [
                {
                    "task_id": "exp_biz_cancel",
                    "status": "cancelled",
                    "record_kind": "business",
                    "client_id": "mac-designer:alice",
                    "client_request_id": "req-cancel-1",
                    "source_width": 1000,
                    "source_height": 1000,
                    "target_width": 1400,
                    "target_height": 1000,
                    "requested_variants": 3,
                    "outputs_count": 0,
                    "created_ts": self.now - 10,
                    "finished_ts": self.now - 5,
                    "updated_ts": self.now - 5,
                }
            ]
        )

        # 不应出现在 failed 筛选中
        failed_tasks, failed_total = job_store.load_admin_tasks(task_type="ps_expand", status="failed")
        self.assertEqual(failed_total, 1)
        self.assertEqual([t["id"] for t in failed_tasks], ["exp_biz_fail"])

        # 应保留为 cancelled，且可通过路由按 status=cancelled 查询
        with patch.object(main, "_current_user", return_value={"id": "admin", "role": "admin"}):
            cancelled_resp = main.admin_tasks(object(), task_type="ps_expand", status="cancelled")
            self.assertEqual(cancelled_resp["total"], 1)
            self.assertEqual(cancelled_resp["tasks"][0]["id"], "exp_biz_cancel")
            self.assertEqual(cancelled_resp["tasks"][0]["status"], "cancelled")

            detail_resp = main.admin_task_detail(object(), "ps_expand", "exp_biz_cancel")
            self.assertEqual(detail_resp["task"]["status"], "cancelled")
            self.assertEqual(detail_resp["task"]["raw_status"], "cancelled")

    def test_many_unsynced_local_expand_tasks_do_not_hit_compound_select_limit(self) -> None:
        with job_store._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS expand_tasks (
                    task_id TEXT PRIMARY KEY,
                    status TEXT NOT NULL,
                    stage TEXT DEFAULT '',
                    client_id TEXT DEFAULT '',
                    client_request_id TEXT DEFAULT '',
                    worker_id TEXT DEFAULT '',
                    input_filename TEXT NOT NULL,
                    spec_json TEXT NOT NULL,
                    outputs_json TEXT DEFAULT '[]',
                    requested_variants INTEGER DEFAULT 3,
                    variants_complete INTEGER DEFAULT 1,
                    variant_warning TEXT DEFAULT '',
                    error_code TEXT,
                    error_message TEXT,
                    duration_ms INTEGER,
                    created_at TEXT NOT NULL,
                    started_at REAL,
                    finished_at TEXT,
                    updated_ts REAL NOT NULL
                )
                """
            )
            now_iso = datetime.now().astimezone().isoformat(timespec="seconds")
            spec_json = '{"source_width": 800, "source_height": 800, "target_width": 1200, "target_height": 800}'
            # 插入 550 条未同步本地业务记录（超过 SQLite 默认 500 项 compound SELECT 上限）
            conn.executemany(
                """
                INSERT INTO expand_tasks (
                    task_id, status, stage, client_id, client_request_id, worker_id,
                    input_filename, spec_json, outputs_json, requested_variants,
                    created_at, updated_ts
                ) VALUES (?, ?, '', ?, ?, 'worker-ps-01', 'in.png', ?, '[]', 3, ?, ?)
                """,
                [
                    (
                        f"exp_bulk_{i:04d}",
                        "cancelled" if i == 0 else "succeeded",
                        "mac-designer:bulk",
                        f"req-bulk-{i}",
                        spec_json,
                        now_iso,
                        self.now + i * 0.001,
                    )
                    for i in range(550)
                ],
            )
            conn.commit()

        tasks, total = job_store.load_admin_tasks(task_type="ps_expand", limit=20)
        self.assertEqual(total, 552)  # 2 synced + 550 unsynced
        self.assertEqual(len(tasks), 20)

        cancelled_tasks, cancelled_total = job_store.load_admin_tasks(task_type="ps_expand", status="cancelled")
        self.assertEqual(cancelled_total, 1)
        self.assertEqual(cancelled_tasks[0]["id"], "exp_bulk_0000")


class AdminPsExpandUserMappingTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_db_path = job_store._DB_PATH
        self.original_login_users = list(job_store.settings.allowed_login_users)
        self.original_login_users_path = job_store.settings.login_users_path
        self.temp_login_users_path = Path(self.temp_dir.name) / "login_users.json"

        initial_users = [
            {"id": "admin", "username": "admin", "display_name": "管理员", "role": "admin", "is_test": False},
            {
                "id": "operator_a",
                "username": "ccz",
                "display_name": "余丛",
                "role": "user",
                "is_test": False,
                "ps_client_ids": ["xljsh-05-010010:yc"],
            },
            {
                "id": "designer_f",
                "username": "zyy",
                "display_name": "张媛媛",
                "role": "user",
                "is_test": False,
            },
            {
                "id": "designer_c",
                "username": "pf",
                "display_name": "彭芳·备用",
                "role": "user",
                "password_hash": "",
                "is_test": False,
            },
            {
                "id": "designer_l",
                "username": "sunshine",
                "display_name": "彭芳",
                "role": "admin",
                "password_hash": "hashed",
                "is_test": False,
                "ps_client_ids": ["xljsh-05-010008:pf"],
            },
            {
                "id": "konne",
                "username": "konne",
                "display_name": "测试号",
                "role": "user",
                "is_test": True,
                "ps_client_ids": ["qa-box:dev"],
            },
        ]
        self.temp_login_users_path.write_text(json.dumps(initial_users, ensure_ascii=False), encoding="utf-8")
        job_store.settings.login_users_path = self.temp_login_users_path
        job_store.settings.reload_login_users()

        job_store._DB_PATH = Path(self.temp_dir.name) / "ps-expand-map.db"
        job_store.init_db()
        self.now = time.time()

        with job_store._connect() as conn:
            conn.executemany(
                "INSERT INTO users (id, username, username_key, created_at) VALUES (?, ?, ?, ?)",
                [
                    ("operator_a", "ccz", "ccz", self.now - 5000),
                    ("designer_l", "sunshine", "sunshine", self.now - 4000),
                ],
            )
            conn.execute(
                """
                INSERT INTO ai_image_jobs
                  (id, user_id, status, model, prompt, size, error, progress, created_at)
                VALUES (?, ?, 'done', 'gpt-image-2.6', '春季海报', 'auto', '', 100, ?)
                """,
                ("ai-op-a", "operator_a", self.now - 200),
            )
            # 模拟历史操作日志（升级前写成了 ps:<client_id>）+ 网页端操作日志
            conn.executemany(
                """
                INSERT INTO operation_logs
                  (user_id, username, action, detail, payload, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                [
                    ("operator_a", "ccz", "ai_image", "web-img", "{}", self.now - 180),
                    (
                        "ps:xljsh-05-010010:yc",
                        "xljsh-05-010010:yc",
                        "ps_expand",
                        "task=exp_legacy_yc status=succeeded",
                        json.dumps({"task_id": "exp_legacy_yc", "client_id": "xljsh-05-010010:yc"}),
                        self.now - 150,
                    ),
                    (
                        "ps:qa-box:dev",
                        "qa-box:dev",
                        "ps_expand",
                        "task=exp_legacy_test status=succeeded",
                        json.dumps({"task_id": "exp_legacy_test", "client_id": "qa-box:dev"}),
                        self.now - 140,
                    ),
                ],
            )
            conn.commit()

        job_store.upsert_ps_expand_stats_records(
            [
                {
                    "task_id": "exp_yc_1",
                    "status": "succeeded",
                    "record_kind": "business",
                    "client_id": "XLJSH-05-010010:YC",  # 大小写混合，应命中显式绑定 operator_a
                    "source_width": 1000,
                    "source_height": 1000,
                    "target_width": 1600,
                    "target_height": 1000,
                    "requested_variants": 3,
                    "outputs_count": 3,
                    "duration_ms": 15000,
                    "created_ts": self.now - 120,
                    "finished_ts": self.now - 105,
                    "updated_ts": self.now - 105,
                },
                {
                    "task_id": "exp_zyy_1",
                    "status": "succeeded",
                    "record_kind": "business",
                    "client_id": "XLJSH-05-010012:zyy",  # 未显式绑定，自动匹配 designer_f
                    "source_width": 800,
                    "source_height": 800,
                    "target_width": 1200,
                    "target_height": 800,
                    "requested_variants": 3,
                    "outputs_count": 3,
                    "duration_ms": 12000,
                    "created_ts": self.now - 100,
                    "finished_ts": self.now - 88,
                    "updated_ts": self.now - 88,
                },
                {
                    "task_id": "exp_pf_1",
                    "status": "succeeded",
                    "record_kind": "business",
                    "client_id": "xljsh-05-010008:pf",  # 显式绑定到 designer_l，不能被 designer_c(pf) 抢走
                    "source_width": 900,
                    "source_height": 900,
                    "target_width": 1200,
                    "target_height": 900,
                    "requested_variants": 3,
                    "outputs_count": 3,
                    "duration_ms": 10000,
                    "created_ts": self.now - 90,
                    "finished_ts": self.now - 80,
                    "updated_ts": self.now - 80,
                },
                {
                    "task_id": "exp_unknown_1",
                    "status": "succeeded",
                    "record_kind": "business",
                    "client_id": "xuduoMacBook.local:xuduo",  # 无匹配项目账号，保留原始值
                    "source_width": 600,
                    "source_height": 600,
                    "target_width": 900,
                    "target_height": 600,
                    "requested_variants": 3,
                    "outputs_count": 3,
                    "duration_ms": 9000,
                    "created_ts": self.now - 80,
                    "finished_ts": self.now - 71,
                    "updated_ts": self.now - 71,
                },
                {
                    "task_id": "exp_bound_test_1",
                    "status": "succeeded",
                    "record_kind": "business",
                    "client_id": "qa-box:dev",  # 绑定到测试账号 konne，应自动归类为 test 并排除出业务统计
                    "source_width": 500,
                    "source_height": 500,
                    "target_width": 700,
                    "target_height": 500,
                    "requested_variants": 3,
                    "outputs_count": 3,
                    "duration_ms": 8000,
                    "created_ts": self.now - 70,
                    "finished_ts": self.now - 62,
                    "updated_ts": self.now - 62,
                },
            ]
        )

    def tearDown(self) -> None:
        job_store._DB_PATH = self.original_db_path
        job_store.settings.login_users_path = self.original_login_users_path
        job_store.settings.allowed_login_users = self.original_login_users
        self.temp_dir.cleanup()

    def test_tasks_and_detail_resolve_project_user_and_preserve_raw_client_id(self) -> None:
        tasks, total = job_store.load_admin_tasks(task_type="ps_expand")
        # 5 条中 qa-box:dev 属于测试账号，被默认过滤，剩 4 条业务任务
        self.assertEqual(total, 4)
        by_id = {t["id"]: t for t in tasks}
        self.assertNotIn("exp_bound_test_1", by_id)

        self.assertEqual(by_id["exp_yc_1"]["user_id"], "operator_a")
        self.assertEqual(by_id["exp_yc_1"]["username"], "ccz")
        self.assertEqual(by_id["exp_yc_1"]["display_name"], "余丛")
        self.assertEqual(by_id["exp_yc_1"]["client_id"], "XLJSH-05-010010:YC")

        # 未在 users 表登录过的 designer_f 也能正确拿到 username 和 display_name
        self.assertEqual(by_id["exp_zyy_1"]["user_id"], "designer_f")
        self.assertEqual(by_id["exp_zyy_1"]["username"], "zyy")
        self.assertEqual(by_id["exp_zyy_1"]["display_name"], "张媛媛")

        # 显式绑定优先于 username 自动匹配：pf 归主号 designer_l（彭芳）而非 designer_c（彭芳·备用）
        self.assertEqual(by_id["exp_pf_1"]["user_id"], "designer_l")
        self.assertEqual(by_id["exp_pf_1"]["username"], "sunshine")
        self.assertEqual(by_id["exp_pf_1"]["display_name"], "彭芳")

        # 未映射设备安全保留原始值
        self.assertEqual(by_id["exp_unknown_1"]["user_id"], "xuduoMacBook.local:xuduo")
        self.assertEqual(by_id["exp_unknown_1"]["display_name"], "")

        # 按项目 user_id 筛选应同时命中网页 AI 生图和 PS 扩图
        op_tasks, op_total = job_store.load_admin_tasks(user_id="operator_a")
        self.assertEqual(op_total, 2)
        self.assertEqual({t["id"] for t in op_tasks}, {"ai-op-a", "exp_yc_1"})

        # 搜索真实姓名与原始计算机名均可命中
        by_name, name_total = job_store.load_admin_tasks(search="张媛媛")
        self.assertEqual(name_total, 1)
        self.assertEqual(by_name[0]["id"], "exp_zyy_1")
        by_host, host_total = job_store.load_admin_tasks(search="010008")
        self.assertEqual(host_total, 1)
        self.assertEqual(by_host[0]["id"], "exp_pf_1")

        # 任务详情同样解析项目用户，同时在 request.client_id 保留原始设备标识
        detail = job_store.load_admin_task_detail("ps_expand", "exp_pf_1")
        self.assertIsNotNone(detail)
        self.assertEqual(detail["user_id"], "designer_l")
        self.assertEqual(detail["username"], "sunshine")
        self.assertEqual(detail["display_name"], "彭芳")
        self.assertEqual(detail["request"]["client_id"], "xljsh-05-010008:pf")

    def test_overview_dedupes_active_users_and_merges_ranking_and_ps_expand_clients(self) -> None:
        with patch("backend.job_store.time.time", return_value=self.now):
            overview = job_store.load_admin_overview(24)

        # 活跃用户：operator_a（网页+历史ps日志+新ps日志合并为1）、designer_f、designer_l、xuduoMacBook.local:xuduo = 4 人
        # 测试账号 qa-box:dev 被排除
        self.assertEqual(overview["active_users"], 4)

        ranking_by_uid = {item["user_id"]: item for item in overview["user_ranking"]}
        self.assertIn("operator_a", ranking_by_uid)
        self.assertEqual(ranking_by_uid["operator_a"]["image_count"], 1)
        self.assertEqual(ranking_by_uid["operator_a"]["ps_expand_count"], 1)
        self.assertEqual(ranking_by_uid["operator_a"]["display_name"], "余丛")
        # 仅有 PS 扩图的成员也会展示在排行中
        self.assertEqual(ranking_by_uid["designer_f"]["ps_expand_count"], 1)
        self.assertEqual(ranking_by_uid["designer_l"]["display_name"], "彭芳")

        ps_clients = {item["user_id"]: item for item in overview["ps_expand"]["by_client"]}
        self.assertEqual(ps_clients["operator_a"]["display_name"], "余丛")
        self.assertTrue(ps_clients["operator_a"]["mapped"])
        self.assertEqual(ps_clients["designer_l"]["username"], "sunshine")
        self.assertFalse(ps_clients["xuduoMacBook.local:xuduo"]["mapped"])
        self.assertEqual(overview["ps_expand"]["total"], 4)
        self.assertEqual(overview["ps_expand"]["test"]["total"], 1)

    def test_operation_logs_unify_legacy_and_new_ps_expand_entries(self) -> None:
        # 筛选 operator_a 应同时包含网页 ai_image、历史 ps:xljsh-05-010010:yc 与新写入的 exp_yc_1
        logs = job_store.load_operation_logs(user_id="operator_a")
        count = job_store.count_operation_logs(user_id="operator_a")
        self.assertEqual(count, 3)
        self.assertEqual(len(logs), 3)
        for item in logs:
            self.assertEqual(item["user_id"], "operator_a")
            self.assertEqual(item["username"], "ccz")
            self.assertEqual(item["display_name"], "余丛")

        # 默认列表应排除映射到测试账号的 ps:qa-box:dev 历史日志
        all_logs = job_store.load_operation_logs(limit=50)
        all_count = job_store.count_operation_logs()
        self.assertEqual(all_count, len(all_logs))
        self.assertFalse(any(item.get("client_id") == "qa-box:dev" for item in all_logs))

    def test_admin_users_api_supports_ps_client_binding_and_conflict_check(self) -> None:
        with patch.object(main, "_current_user", return_value={"id": "admin", "username": "admin", "role": "admin"}):
            resp = main.admin_users(object(), include_test=False)
            users_by_id = {u["id"]: u for u in resp["users"]}
            self.assertEqual(users_by_id["operator_a"]["total_ps_expand"], 1)
            self.assertEqual(users_by_id["operator_a"]["ps_client_ids"], ["xljsh-05-010010:yc"])
            self.assertEqual(users_by_id["designer_f"]["total_ps_expand"], 1)
            self.assertEqual(users_by_id["designer_l"]["total_ps_expand"], 1)

            clients_by_id = {c["client_id"]: c for c in resp["ps_expand_clients"]}
            self.assertEqual(clients_by_id["XLJSH-05-010010:YC"]["match_source"], "explicit")
            self.assertEqual(clients_by_id["XLJSH-05-010012:zyy"]["match_source"], "auto")
            self.assertEqual(clients_by_id["xuduoMacBook.local:xuduo"]["match_source"], "unmapped")

            # 把已被 operator_a 绑定的设备绑给 designer_f 应报 409 冲突
            with self.assertRaises(HTTPException) as ctx:
                main.admin_update_user(object(), "designer_f", {"ps_client_ids": ["XLJSH-05-010010:YC"]})
            self.assertEqual(ctx.exception.status_code, 409)

            # 把未映射的 xuduoMacBook.local:xuduo 绑定给 designer_f，历史统计立即生效
            updated = main.admin_update_user(
                object(),
                "designer_f",
                {"ps_client_ids": ["xuduoMacBook.local:xuduo"]},
            )
            self.assertEqual(updated["user"]["ps_client_ids"], ["xuduoMacBook.local:xuduo"])

        tasks, total = job_store.load_admin_tasks(task_type="ps_expand", user_id="designer_f")
        self.assertEqual(total, 2)
        self.assertEqual({t["id"] for t in tasks}, {"exp_zyy_1", "exp_unknown_1"})

    def test_builtin_default_ps_client_map_works_without_config_and_can_be_overridden(self) -> None:
        # 即使 login_users.json 里完全没有配置 ps_client_ids，这 5 台已知设备也能直接映射
        bare_users = [
            {"id": "operator_a", "username": "ccz", "display_name": "余丛", "role": "user"},
            {"id": "wp", "username": "wp", "display_name": "王屏", "role": "user"},
            {"id": "designer_j", "username": "hf", "display_name": "皇甫", "role": "user"},
            {"id": "operator_g", "username": "nj", "display_name": "倪杰", "role": "user"},
            {"id": "designer_c", "username": "pf", "display_name": "彭芳·备用", "role": "user"},
            {"id": "designer_l", "username": "sunshine", "display_name": "彭芳", "role": "admin"},
        ]
        job_store.settings.allowed_login_users = bare_users

        self.assertEqual(job_store.settings.resolve_ps_expand_user("xljsh-05-010010:yc")["id"], "operator_a")
        self.assertEqual(job_store.settings.resolve_ps_expand_user("XLJSH-05-010015:wangping")["id"], "wp")
        self.assertEqual(job_store.settings.resolve_ps_expand_user("xljsh-05-010002:hfpy")["id"], "designer_j")
        self.assertEqual(job_store.settings.resolve_ps_expand_user("WIN-RH1R63NCGBA:nijie")["id"], "operator_g")
        self.assertEqual(job_store.settings.resolve_ps_expand_user("xljsh-05-010008:pf")["id"], "designer_l")

        # 显式绑定到其他账号时，应覆盖内置默认映射
        bare_users[0]["ps_client_ids"] = ["xljsh-05-010008:pf"]
        self.assertEqual(job_store.settings.resolve_ps_expand_user("xljsh-05-010008:pf")["id"], "operator_a")

    def test_rebinding_ps_client_migrates_operation_logs_users_and_overview_immediately(self) -> None:
        # 新写入的 ps_expand 操作日志应保留原始 ps:<client_id>，以便改绑后实时迁移
        with job_store._connect() as conn:
            raw_uids = [
                r["user_id"]
                for r in conn.execute(
                    "SELECT user_id FROM operation_logs WHERE action = 'ps_expand' AND detail LIKE 'task=exp_yc_1 %'"
                ).fetchall()
            ]
        self.assertEqual(raw_uids, ["ps:XLJSH-05-010010:YC"])

        # 把 xljsh-05-010010:yc 从 operator_a 改绑到 designer_f
        with patch.object(main, "_current_user", return_value={"id": "admin", "username": "admin", "role": "admin"}):
            main.admin_update_user(object(), "operator_a", {"ps_client_ids": []})
            main.admin_update_user(object(), "designer_f", {"ps_client_ids": ["xljsh-05-010010:yc"]})

        # 旧账号 operator_a 仅剩自己的网页 ai_image 日志，不再带出改绑后的 PS 扩图日志
        op_logs = job_store.load_operation_logs(user_id="operator_a")
        self.assertEqual(job_store.count_operation_logs(user_id="operator_a"), 1)
        self.assertEqual([item["action"] for item in op_logs], ["ai_image"])

        # 新账号 designer_f 立刻拿到原有 zy + 迁移过来的 2 条 yc 日志（历史 legacy + 新写入 exp_yc_1）
        df_logs = job_store.load_operation_logs(user_id="designer_f")
        self.assertEqual(job_store.count_operation_logs(user_id="designer_f"), 3)
        self.assertTrue(all(item["user_id"] == "designer_f" and item["display_name"] == "张媛媛" for item in df_logs))

        users_by_id = {u["id"]: u for u in job_store.load_admin_users()}
        self.assertEqual(users_by_id["operator_a"]["total_operations"], 1)
        self.assertEqual(users_by_id["operator_a"]["total_ps_expand"], 0)
        self.assertEqual(users_by_id["designer_f"]["total_operations"], 3)
        self.assertEqual(users_by_id["designer_f"]["total_ps_expand"], 2)

        # 再将设备改绑给测试账号 konne，所有正式统计与活跃用户均即时排除该设备
        with patch.object(main, "_current_user", return_value={"id": "admin", "username": "admin", "role": "admin"}):
            main.admin_update_user(object(), "designer_f", {"ps_client_ids": []})
            main.admin_update_user(object(), "konne", {"ps_client_ids": ["qa-box:dev", "xljsh-05-010010:yc"]})

        self.assertEqual(job_store.count_operation_logs(user_id="designer_f"), 1)
        all_logs = job_store.load_operation_logs(limit=50)
        self.assertFalse(any((item.get("client_id") or "").casefold() == "xljsh-05-010010:yc" for item in all_logs))
        with patch("backend.job_store.time.time", return_value=self.now):
            overview = job_store.load_admin_overview(24)
        self.assertEqual(overview["ps_expand"]["total"], 3)
        self.assertEqual(overview["ps_expand"]["test"]["total"], 2)

    def test_generic_os_usernames_do_not_auto_match_admin_but_allow_explicit_binding(self) -> None:
        # 常见 Windows 通用系统用户名不得在 Tier 4 自动误匹配到 admin 管理员账号
        for cid in ("DESKTOP-001:Admin", "WIN-PC:Administrator", "LAPTOP-01:user", "admin"):
            self.assertIsNone(job_store.settings.resolve_ps_expand_user(cid))

        # 显式绑定后可以正常归属到指定项目账号
        with patch.object(main, "_current_user", return_value={"id": "admin", "username": "admin", "role": "admin"}):
            main.admin_update_user(object(), "designer_f", {"ps_client_ids": ["DESKTOP-001:Admin"]})
        resolved = job_store.settings.resolve_ps_expand_user("desktop-001:admin")
        self.assertIsNotNone(resolved)
        self.assertEqual(resolved["id"], "designer_f")

    def test_post_and_put_admin_users_ps_client_validation_conflict_and_clear(self) -> None:
        with patch.object(main, "_current_user", return_value={"id": "admin", "username": "admin", "role": "admin"}):
            # POST 非法类型 ps_client_ids 返回 400
            with self.assertRaises(HTTPException) as bad_ctx:
                main.admin_create_user(
                    object(),
                    {"username": "newbie", "password": "secret", "ps_client_ids": {"bad": 1}},
                )
            self.assertEqual(bad_ctx.exception.status_code, 400)

            # POST 跨账号冲突返回 409
            with self.assertRaises(HTTPException) as conflict_ctx:
                main.admin_create_user(
                    object(),
                    {"username": "newbie", "password": "secret", "ps_client_ids": ["XLJSH-05-010010:YC"]},
                )
            self.assertEqual(conflict_ctx.exception.status_code, 409)

            # PUT 传入空数组可清空绑定并持久化
            cleared = main.admin_update_user(object(), "operator_a", {"ps_client_ids": []})
            self.assertEqual(cleared["user"]["ps_client_ids"], [])
            persisted = json.loads(self.temp_login_users_path.read_text(encoding="utf-8"))
            op_entry = next(u for u in persisted if u["id"] == "operator_a")
            self.assertNotIn("ps_client_ids", op_entry)

    def test_unsynced_local_expand_tasks_map_user_and_filter_test_accounts(self) -> None:
        with job_store._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS expand_tasks (
                    task_id TEXT PRIMARY KEY,
                    status TEXT NOT NULL,
                    stage TEXT DEFAULT '',
                    client_id TEXT DEFAULT '',
                    client_request_id TEXT DEFAULT '',
                    worker_id TEXT DEFAULT '',
                    input_filename TEXT NOT NULL,
                    spec_json TEXT NOT NULL,
                    outputs_json TEXT DEFAULT '[]',
                    requested_variants INTEGER DEFAULT 3,
                    variants_complete INTEGER DEFAULT 1,
                    variant_warning TEXT DEFAULT '',
                    error_code TEXT,
                    error_message TEXT,
                    duration_ms INTEGER,
                    created_at TEXT NOT NULL,
                    started_at REAL,
                    finished_at TEXT,
                    updated_ts REAL NOT NULL
                )
                """
            )
            now_iso = datetime.now().astimezone().isoformat(timespec="seconds")
            spec_json = '{"source_width": 800, "source_height": 800, "target_width": 1200, "target_height": 800}'
            conn.executemany(
                """
                INSERT INTO expand_tasks (
                    task_id, status, stage, client_id, client_request_id, worker_id,
                    input_filename, spec_json, outputs_json, requested_variants,
                    created_at, updated_ts
                ) VALUES (?, 'processing', 'generating', ?, ?, 'worker-ps-01', 'in.png', ?, '[]', 3, ?, ?)
                """,
                [
                    ("exp_local_yc", "xljsh-05-010010:yc", "req-local-yc", spec_json, now_iso, self.now),
                    ("exp_local_test_bound", "qa-box:dev", "req-local-test", spec_json, now_iso, self.now),
                ],
            )
            conn.commit()

        active_tasks, active_total = job_store.load_admin_tasks(task_type="ps_expand", status="active")
        self.assertEqual(active_total, 1)
        self.assertEqual(active_tasks[0]["id"], "exp_local_yc")
        self.assertEqual(active_tasks[0]["user_id"], "operator_a")
        self.assertEqual(active_tasks[0]["display_name"], "余丛")
        self.assertEqual(active_tasks[0]["client_id"], "xljsh-05-010010:yc")

        op_tasks, op_total = job_store.load_admin_tasks(task_type="ps_expand", user_id="operator_a")
        self.assertEqual(op_total, 2)
        self.assertEqual({t["id"] for t in op_tasks}, {"exp_yc_1", "exp_local_yc"})



