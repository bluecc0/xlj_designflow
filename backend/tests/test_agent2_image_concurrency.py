"""Tests for unlimited per-turn image generation, shared per-model concurrency=4 queueing, and >6 reminder prompt."""
from __future__ import annotations

import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from backend import ai_job_recovery
from backend.agent2 import prompts, store, tools


def _make_job_record(kwargs: dict) -> dict:
    return {
        "id": kwargs["job_id"],
        "user_id": kwargs["user_id"],
        "status": kwargs["status"],
        "model": kwargs["model"],
        "prompt": kwargs["prompt"],
        "size": kwargs["size"],
        "provider": kwargs.get("provider") or "auto",
        "resolution": kwargs.get("resolution") or "",
        "original_prompt": kwargs.get("original_prompt") or kwargs["prompt"],
        "resolved_prompt": kwargs.get("resolved_prompt") or kwargs["prompt"],
        "prompt_trace": "",
        "has_reference": kwargs.get("has_reference", False),
        "reference_count": kwargs.get("reference_count", 0),
        "request_meta": kwargs["request_meta"],
        "created_at": kwargs["created_at"],
        "progress": 0,
        "task_id": "",
        "image_url": "",
    }


def _make_ctx() -> SimpleNamespace:
    return SimpleNamespace(
        user={"id": "u1", "username": "tester"},
        session_id="s1",
        turn_id="t1",
        call_id="c1",
        state={},
        emit=AsyncMock(),
        publish=None,
    )


class Agent2ImageConcurrencyTests(unittest.IsolatedAsyncioTestCase):
    async def test_single_turn_allows_more_than_12_images_across_batches(self) -> None:
        ctx = SimpleNamespace(user={"id": "u1"}, session_id="s1", turn_id="t1", state={})
        events = [{"turn_id": "t1", "type": "turn.started", "payload": {"text": "生成18张海报"}}]
        counter = 0

        async def fake_generate_one(ctx, index, item, **kwargs):
            nonlocal counter
            counter += 1
            return {"id": f"img_{counter}", "index": index, "label": item.get("label") or ""}

        with patch.object(store, "list_events", return_value=events), \
             patch.object(store, "turn_characters", return_value=[]), \
             patch.object(tools, "check_reference_roles", AsyncMock(return_value=None)), \
             patch.object(tools, "check_submission", AsyncMock(return_value=None)), \
             patch.object(tools, "_generate_one", AsyncMock(side_effect=fake_generate_one)):
            for batch in range(3):
                result = await tools.generate_image(ctx, {
                    "model": "gpt-image-2.6",
                    "images": [{"prompt": f"poster {batch}-{i}"} for i in range(6)],
                })
                self.assertNotIn("error", result)
                self.assertEqual(len(result["images"]), 6)
        self.assertEqual(ctx.state["images"], 18)

    async def test_same_model_limits_to_4_concurrent_and_delays_queued(self) -> None:
        active = 0
        peak = 0
        sleep_calls: list[float] = []
        jobs: dict[str, dict] = {}
        real_sleep = asyncio.sleep

        async def fake_sleep(delay: float):
            if delay == ai_job_recovery.MODEL_QUEUE_DELAY_SECONDS:
                sleep_calls.append(delay)
            await real_sleep(0)

        def fake_save_job(**kwargs):
            jobs[kwargs["job_id"]] = _make_job_record(kwargs)

        async def fake_bg_worker(**kwargs):
            nonlocal active, peak
            job_id = kwargs["job_id"]
            active += 1
            peak = max(peak, active)
            try:
                await real_sleep(0.03)
                jobs[job_id]["status"] = "done"
                jobs[job_id]["image_url"] = f"/ai-images/{job_id}.png"
            finally:
                active -= 1

        ctx = _make_ctx()
        fake_main = SimpleNamespace(_execute_ai_image_background=fake_bg_worker)

        with patch.object(store, "list_events", return_value=[]), \
             patch.object(store, "turn_characters", return_value=[]), \
             patch.object(ai_job_recovery, "MODEL_QUEUE_DELAY_SECONDS", 0.05), \
             patch.object(ai_job_recovery, "load_ai_image_job", side_effect=lambda jid: jobs.get(jid)), \
             patch.object(ai_job_recovery, "save_image_checkpoint", lambda *a, **kw: None), \
             patch.object(ai_job_recovery.asyncio, "sleep", side_effect=fake_sleep), \
             patch.object(tools, "JOB_POLL_SECONDS", 0.01), \
             patch.object(tools, "_main", return_value=fake_main), \
             patch.object(tools, "save_ai_image_job", side_effect=fake_save_job), \
             patch.object(tools, "load_ai_image_job", side_effect=lambda jid: jobs.get(jid)), \
             patch.object(tools, "create_job_artifact", side_effect=lambda j: ({"id": f"art_{j['id']}", "url": "/u"}, {})):
            results = await asyncio.gather(*[
                tools._generate_one(
                    ctx, i, {"prompt": f"p{i}", "label": f"L{i}"},
                    model="gpt-image-2.6", variant="flare", size="1:1", resolution="1K",
                    refs=[], group_id=None, group_type=None,
                )
                for i in range(6)
            ])

        self.assertEqual(len(results), 6)
        self.assertTrue(all(r.get("id") for r in results))
        self.assertEqual(peak, 4)
        self.assertEqual(len(sleep_calls), 2)

    async def test_different_models_have_independent_concurrency_slots(self) -> None:
        per_model_active: dict[str, int] = {}
        per_model_peak: dict[str, int] = {}
        total_active = 0
        total_peak = 0
        jobs: dict[str, dict] = {}
        real_sleep = asyncio.sleep

        def fake_save_job(**kwargs):
            jobs[kwargs["job_id"]] = _make_job_record(kwargs)

        async def fake_bg_worker(**kwargs):
            nonlocal total_active, total_peak
            job_id = kwargs["job_id"]
            model = kwargs["model"]
            per_model_active[model] = per_model_active.get(model, 0) + 1
            per_model_peak[model] = max(per_model_peak.get(model, 0), per_model_active[model])
            total_active += 1
            total_peak = max(total_peak, total_active)
            try:
                await real_sleep(0.03)
                jobs[job_id]["status"] = "done"
                jobs[job_id]["image_url"] = f"/ai-images/{job_id}.png"
            finally:
                per_model_active[model] -= 1
                total_active -= 1

        ctx = _make_ctx()
        fake_main = SimpleNamespace(_execute_ai_image_background=fake_bg_worker)

        with patch.object(store, "list_events", return_value=[]), \
             patch.object(store, "turn_characters", return_value=[]), \
             patch.object(ai_job_recovery, "MODEL_QUEUE_DELAY_SECONDS", 0.0), \
             patch.object(ai_job_recovery, "load_ai_image_job", side_effect=lambda jid: jobs.get(jid)), \
             patch.object(ai_job_recovery, "save_image_checkpoint", lambda *a, **kw: None), \
             patch.object(tools, "JOB_POLL_SECONDS", 0.01), \
             patch.object(tools, "_main", return_value=fake_main), \
             patch.object(tools, "save_ai_image_job", side_effect=fake_save_job), \
             patch.object(tools, "load_ai_image_job", side_effect=lambda jid: jobs.get(jid)), \
             patch.object(tools, "create_job_artifact", side_effect=lambda j: ({"id": f"art_{j['id']}", "url": "/u"}, {})):
            models = ["gpt-image-2.6"] * 4 + ["nano-banana-pro"] * 4
            results = await asyncio.gather(*[
                tools._generate_one(
                    ctx, i, {"prompt": f"p{i}", "label": f"L{i}"},
                    model=m, variant="flare", size="1:1", resolution="1K",
                    refs=[], group_id=None, group_type=None,
                )
                for i, m in enumerate(models)
            ])

        self.assertEqual(len(results), 8)
        self.assertEqual(per_model_peak["gpt-image-2.6"], 4)
        self.assertEqual(per_model_peak["nano-banana-pro"], 4)
        self.assertGreater(total_peak, 4)

    async def test_queued_jobs_persisted_and_recovery_scan_cannot_bypass_concurrency_limit(self) -> None:
        active = 0
        peak = 0
        run_counts: dict[str, int] = {}
        jobs: dict[str, dict] = {}
        four_started = asyncio.Event()
        release = asyncio.Event()

        def fake_save_job(**kwargs):
            jobs[kwargs["job_id"]] = _make_job_record(kwargs)

        async def fake_bg_worker(**kwargs):
            nonlocal active, peak
            job_id = kwargs["job_id"]
            run_counts[job_id] = run_counts.get(job_id, 0) + 1
            active += 1
            peak = max(peak, active)
            if active == 4:
                four_started.set()
            try:
                await release.wait()
                jobs[job_id]["status"] = "done"
                jobs[job_id]["image_url"] = f"/ai-images/{job_id}.png"
            finally:
                active -= 1

        ctx = _make_ctx()
        fake_main = SimpleNamespace(_execute_ai_image_background=fake_bg_worker)

        with patch.object(store, "list_events", return_value=[]), \
             patch.object(store, "turn_characters", return_value=[]), \
             patch.object(ai_job_recovery, "MODEL_QUEUE_DELAY_SECONDS", 0.0), \
             patch.object(ai_job_recovery, "load_ai_image_job", side_effect=lambda jid: jobs.get(jid)), \
             patch.object(ai_job_recovery, "save_image_checkpoint", lambda *a, **kw: None), \
             patch.object(tools, "JOB_POLL_SECONDS", 0.01), \
             patch.object(tools, "_main", return_value=fake_main), \
             patch.object(tools, "save_ai_image_job", side_effect=fake_save_job), \
             patch.object(tools, "load_ai_image_job", side_effect=lambda jid: jobs.get(jid)), \
             patch.object(tools, "create_job_artifact", side_effect=lambda j: ({"id": f"art_{j['id']}", "url": "/u"}, {})):
            tasks = [
                asyncio.create_task(tools._generate_one(
                    ctx, i, {"prompt": f"p{i}", "label": f"L{i}"},
                    model="gpt-image-2.6", variant="flare", size="1:1", resolution="1K",
                    refs=[], group_id=None, group_type=None,
                ))
                for i in range(6)
            ]
            await asyncio.wait_for(four_started.wait(), timeout=2.0)
            # 1) 前 4 张运行、后 2 张排队时，6 条任务均已落库
            self.assertEqual(len(jobs), 6)
            self.assertTrue(all(j["status"] == "processing" for j in jobs.values()))
            # 2) 模拟 15 秒恢复扫描同时尝试恢复全部 6 条 processing 任务，不能绕过 4 并发或重复执行
            await asyncio.gather(*[
                ai_job_recovery.execute_image_job(fake_bg_worker, jid)
                for jid in list(jobs.keys())
            ])
            self.assertEqual(active, 4)
            self.assertEqual(peak, 4)
            release.set()
            results = await asyncio.gather(*tasks)

        self.assertEqual(len(results), 6)
        self.assertTrue(all(r.get("id") for r in results))
        self.assertEqual(peak, 4)
        self.assertEqual(len(run_counts), 6)
        self.assertTrue(all(c == 1 for c in run_counts.values()))

    async def test_pure_recovery_scan_after_restart_also_respects_4_concurrency_limit(self) -> None:
        active = 0
        peak = 0
        real_sleep = asyncio.sleep
        jobs = {
            f"rec_{i}": _make_job_record({
                "job_id": f"rec_{i}", "user_id": "u1", "status": "processing",
                "model": "gpt-image-2.6", "prompt": f"p{i}", "size": "1:1",
                "request_meta": {"source": "agent2", "recovery": {"version": 1, "phase": "queued"}},
                "created_at": 1.0,
            })
            for i in range(6)
        }

        async def fake_bg_worker(**kwargs):
            nonlocal active, peak
            job_id = kwargs["job_id"]
            active += 1
            peak = max(peak, active)
            try:
                await real_sleep(0.03)
                jobs[job_id]["status"] = "done"
                jobs[job_id]["image_url"] = f"/ai-images/{job_id}.png"
            finally:
                active -= 1

        with patch.object(ai_job_recovery, "MODEL_QUEUE_DELAY_SECONDS", 0.0), \
             patch.object(ai_job_recovery, "load_ai_image_job", side_effect=lambda jid: jobs.get(jid)), \
             patch.object(ai_job_recovery, "save_image_checkpoint", lambda *a, **kw: None):
            await asyncio.gather(*[
                ai_job_recovery.execute_image_job(fake_bg_worker, jid)
                for jid in jobs
            ])

        self.assertEqual(peak, 4)
        self.assertTrue(all(j["status"] == "done" for j in jobs.values()))

    async def test_foreground_timeout_does_not_release_model_concurrency_slot(self) -> None:
        active = 0
        peak = 0
        jobs: dict[str, dict] = {}
        real_sleep = asyncio.sleep

        def fake_save_job(**kwargs):
            jobs[kwargs["job_id"]] = _make_job_record(kwargs)

        async def fake_bg_worker(**kwargs):
            nonlocal active, peak
            job_id = kwargs["job_id"]
            active += 1
            peak = max(peak, active)
            try:
                await real_sleep(0.08)
                jobs[job_id]["status"] = "done"
                jobs[job_id]["image_url"] = f"/ai-images/{job_id}.png"
            finally:
                active -= 1

        ctx = _make_ctx()
        fake_main = SimpleNamespace(_execute_ai_image_background=fake_bg_worker)

        with patch.object(store, "list_events", return_value=[]), \
             patch.object(store, "turn_characters", return_value=[]), \
             patch.object(ai_job_recovery, "MODEL_QUEUE_DELAY_SECONDS", 0.0), \
             patch.object(ai_job_recovery, "load_ai_image_job", side_effect=lambda jid: jobs.get(jid)), \
             patch.object(ai_job_recovery, "save_image_checkpoint", lambda *a, **kw: None), \
             patch.object(tools, "JOB_POLL_SECONDS", 0.01), \
             patch.object(tools, "JOB_MAX_WAIT_SECONDS", 0.015), \
             patch.object(tools, "_main", return_value=fake_main), \
             patch.object(tools, "save_ai_image_job", side_effect=fake_save_job), \
             patch.object(tools, "load_ai_image_job", side_effect=lambda jid: jobs.get(jid)), \
             patch.object(tools, "create_job_artifact", side_effect=lambda j: ({"id": f"art_{j['id']}", "url": "/u"}, {})):
            results = await asyncio.gather(*[
                tools._generate_one(
                    ctx, i, {"prompt": f"p{i}", "label": f"L{i}"},
                    model="gpt-image-2.6", variant="flare", size="1:1", resolution="1K",
                    refs=[], group_id=None, group_type=None,
                )
                for i in range(6)
            ])
            self.assertTrue(any("生成超时" in (r.get("error") or "") for r in results))
            pending_workers = list(tools._BACKGROUND_WORKERS)
            if pending_workers:
                await asyncio.gather(*pending_workers)

        self.assertEqual(peak, 4)
        self.assertEqual(len(jobs), 6)
        self.assertTrue(all(j["status"] == "done" for j in jobs.values()))

    def test_prompt_reminds_over_6_images_and_has_no_12_image_cap(self) -> None:
        self.assertIn("本轮任务计划生成", prompts.SYSTEM_PROMPT)
        self.assertNotIn("一轮最多 12 张", prompts.SYSTEM_PROMPT)


if __name__ == "__main__":
    unittest.main()
