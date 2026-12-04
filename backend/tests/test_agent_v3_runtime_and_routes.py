"""Unit & HTTP integration tests for Agent v3 RoutedModel, vision inspection, and FastAPI routes."""
from __future__ import annotations

import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
from PIL import Image
from pydantic_ai.messages import (
    ModelRequest,
    ModelResponse,
    RetryPromptPart,
    TextPart,
    ToolCallPart,
    ToolReturnPart,
    UserPromptPart,
)
from pydantic_ai.models.function import DeltaToolCall, FunctionModel

from backend import job_store
from backend.agent_v3 import routes, runtime, service, store
from backend.agent_v3.state import ArtifactVersionRecord, SessionWorkspace
from backend.config import settings


def _png_bytes(color=(100, 140, 200)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), color).save(buf, format="PNG")
    return buf.getvalue()


class AgentV3RuntimeAndRoutesTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        self.root = Path(self.tmpdir.name)
        self._orig_db = job_store._DB_PATH
        self._orig_out = settings.output_path
        self._orig_mem = settings.user_memory_path

        job_store._DB_PATH = self.root / "test_routes.db"
        settings.output_path = self.root / "output"
        settings.user_memory_path = self.root / "memories"
        settings.output_path.mkdir(parents=True, exist_ok=True)
        settings.user_memory_path.mkdir(parents=True, exist_ok=True)

        self._skill_patch = patch.object(service, "_user_skill_dir", lambda user: None)
        self._skill_patch.start()

        job_store.init_db()
        store.init_tables()

        self.current_user = {"id": "u_admin", "username": "admin", "role": "admin"}
        self.app = FastAPI()

        @self.app.middleware("http")
        async def _inject_user(request: Request, call_next):
            request.state.user = self.current_user
            return await call_next(request)

        self.app.include_router(routes.router)
        self.client = TestClient(self.app)

    def tearDown(self) -> None:
        self._skill_patch.stop()
        job_store._DB_PATH = self._orig_db
        settings.output_path = self._orig_out
        settings.user_memory_path = self._orig_mem
        self.tmpdir.cleanup()

    def test_messages_to_openai_handles_tool_calls_returns_and_retries(self):
        msgs = [
            ModelRequest(parts=[UserPromptPart(content="做一张海报")]),
            ModelResponse(parts=[
                TextPart(content="好的"),
                ToolCallPart(tool_name="generate_image", args={"images": []}, tool_call_id="c1"),
            ]),
            ModelRequest(parts=[
                RetryPromptPart(content="images 不能为空", tool_name="generate_image", tool_call_id="c1"),
            ]),
            ModelResponse(parts=[
                ToolCallPart(tool_name="generate_image", args={"images": [{"prompt": "海报"}]}, tool_call_id="c2"),
            ]),
            ModelRequest(parts=[
                ToolReturnPart(tool_name="generate_image", content={"images": [{"id": "img_1"}]}, tool_call_id="c2"),
            ]),
        ]
        out = runtime._messages_to_openai(msgs, instructions="SYS")
        self.assertEqual(out[0], {"role": "system", "content": "SYS"})
        self.assertEqual(out[1], {"role": "user", "content": "做一张海报"})
        self.assertEqual(out[2]["role"], "assistant")
        self.assertEqual(out[2]["tool_calls"][0]["id"], "c1")
        self.assertEqual(out[3]["role"], "tool")
        self.assertEqual(out[3]["tool_call_id"], "c1")
        self.assertEqual(out[5]["role"], "tool")
        self.assertEqual(out[5]["tool_call_id"], "c2")

    def test_routed_model_build_body_includes_instruction_parts(self):
        from types import SimpleNamespace
        from pydantic_ai.messages import InstructionPart
        from pydantic_ai.models import ModelRequestParameters

        model = runtime.RoutedModel()
        route = SimpleNamespace(provider="sub2api", model="gpt-6.1-sol", base_url="http://x/v1", api_key="k", extra_body={})
        params = ModelRequestParameters(instruction_parts=[InstructionPart(content="SYS_V3")])
        msgs = [ModelRequest(parts=[UserPromptPart(content="你好")])]
        openai_msgs, body = model._build_body(route, msgs, None, params, stream=True)
        self.assertEqual(openai_msgs[0], {"role": "system", "content": "SYS_V3"})
        self.assertEqual(openai_msgs[1], {"role": "user", "content": "你好"})
        self.assertTrue(body.get("stream"))

    def test_http_routes_config_sessions_stream_answer_and_admin_traces(self):
        # 1. Config endpoint
        cfg = self.client.get("/agent3/config")
        self.assertEqual(cfg.status_code, 200)
        self.assertTrue(cfg.json()["enabled"])

        # 2. Full rollout by default; emergency AGENT_V3_ALLOW_USERS=off restricts non-admins
        self.current_user = {"id": "u_guest", "username": "guest", "role": "user"}
        with patch.dict(os.environ, {"AGENT_V3_ALLOW_USERS": ""}, clear=False):
            self.assertTrue(self.client.get("/agent3/config").json()["enabled"])
        with patch.dict(os.environ, {"AGENT_V3_ALLOW_USERS": "off"}, clear=False):
            self.assertFalse(self.client.get("/agent3/config").json()["enabled"])
            self.assertEqual(self.client.post("/agent3/sessions").status_code, 403)
        self.current_user = {"id": "u_admin", "username": "admin", "role": "admin"}

        # 3. Create session & send message triggering ask_user
        sess = self.client.post("/agent3/sessions").json()
        sid = sess["id"]

        async def sfn_ask(messages, info):
            yield {
                0: DeltaToolCall(
                    name="ask_user",
                    json_args=json.dumps({
                        "question": "需要什么主题？",
                        "options": ["跑鞋促销", "夏季新品"],
                    }, ensure_ascii=False),
                    tool_call_id="call_q1",
                )
            }

        with (
            patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_ask)),
            patch.object(routes, "enforce_user_quota_http", lambda *a, **kw: None),
        ):
            resp = self.client.post(f"/agent3/sessions/{sid}/messages", data={"message": "做个海报", "request_id": "message_receipt_1"})
        self.assertEqual(resp.status_code, 200)
        self.assertIn("input.required", resp.text)

        # 4. Snapshot shows waiting_user turn
        snap = self.client.get(f"/agent3/sessions/{sid}").json()
        started = next(ev for ev in snap["events"] if ev["type"] == "turn.started")
        self.assertEqual(started["payload"]["request_id"], "message_receipt_1")
        self.assertEqual(snap["active_turn"]["status"], "waiting_user")
        turn_id = snap["active_turn"]["id"]

        # 5. Resume with structured choice_payload
        async def sfn_done(messages, info):
            yield "收到，按跑鞋促销来设计。"

        with (
            patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_done)),
            patch.object(routes, "enforce_user_quota_http", lambda *a, **kw: None),
        ):
            ans = self.client.post(
                f"/agent3/turns/{turn_id}/answer",
                data={
                    "answer": "跑鞋促销",
                    "request_id": "answer_receipt_2",
                    "choice_payload": json.dumps({"choice_id": "opt_1", "label": "跑鞋促销"}, ensure_ascii=False),
                },
            )
        self.assertEqual(ans.status_code, 200)
        self.assertIn("turn.finished", ans.text)
        completed = self.client.get(f"/agent3/sessions/{sid}").json()
        answered = next(ev for ev in completed["events"] if ev["type"] == "input.answered")
        self.assertEqual(answered["payload"]["request_id"], "answer_receipt_2")

        # 6. Admin trace endpoint returns both channels & workspace
        traces = self.client.get(f"/agent3/sessions/{sid}/traces")
        self.assertEqual(traces.status_code, 200)
        self.assertIn("workspace", traces.json())
        self.assertTrue(len(traces.json()["events"]) >= 4)

    def test_analyze_image_auto_attaches_version_refs_and_requirements(self):
        import asyncio

        sess = store.create_session(self.current_user["id"], title="inspect")
        ref = service.save_upload(self.current_user, sess["id"], _png_bytes((255, 0, 0)), "orig.png")
        gen_path = settings.output_path / "gen_test.png"
        gen_path.write_bytes(_png_bytes((0, 255, 0)))
        gen_art = store.create_artifact(
            session_id=sess["id"],
            user_id=self.current_user["id"],
            kind="image",
            url="/output/gen_test.png",
            path=str(gen_path),
            label="返修版",
            parent_id=ref["id"],
            root_id=ref["id"],
            meta={
                "reference_image_ids": [ref["id"]],
                "user_requirements": ["边框保持正六边形", "篮筐缩小下移"],
            },
        )
        ws = SessionWorkspace()
        ws.record_version(
            ArtifactVersionRecord(
                artifact_id=gen_art["id"],
                root_id=ref["id"],
                parent_id=ref["id"],
                label="返修版",
                compiled_references=[{"position": 1, "artifact_id": ref["id"], "role": "edit_base", "description": "原图"}],
                user_requirements=["边框保持正六边形", "篮筐缩小下移"],
            )
        )
        store.save_session_state(sess["id"], workspace_json=ws.to_json())
        sess = store.get_session(sess["id"], self.current_user["id"])

        captured_payloads = []

        async def fake_vlm(purpose, payload, **kwargs):
            captured_payloads.append(payload)
            m = MagicMock()
            m.json.return_value = {"choices": [{"message": {"content": "正六边形符合，篮筐已缩小。"}}]}
            return m

        step = {"n": 0}
        async def sfn_check(messages, info):
            step["n"] += 1
            if step["n"] == 1:
                yield {
                    0: DeltaToolCall(
                        name="analyze_image",
                        json_args=json.dumps({"image_id": gen_art["id"], "question": "检查边框是否为正六边形"}, ensure_ascii=False),
                        tool_call_id="call_vis1",
                    )
                }
            else:
                yield "已核对：正六边形符合，篮筐已缩小。"

        async def _run():
            with (
                patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_check)),
                patch("backend.agent_v3.tools.vision.routed_chat_completion", fake_vlm),
                patch("backend.agent_v3.tools.vision.check_user_quota", lambda *a, **kw: None),
            ):
                return [c async for c in service.start_turn(self.current_user, sess, "帮我看看边框是不是正六边形", [])]

        asyncio.run(_run())
        self.assertEqual(len(captured_payloads), 1)
        user_content = captured_payloads[0]["messages"][0]["content"]
        # Both generated image AND original reference image were sent to VLM automatically!
        image_parts = [p for p in user_content if p.get("type") == "image_url"]
        text_joined = "\n".join(p.get("text", "") for p in user_content if p.get("type") == "text")
        self.assertEqual(len(image_parts), 2)
        self.assertIn("边框保持正六边形", text_joined)
        self.assertIn("篮筐缩小下移", text_joined)

    def test_analyze_image_on_raw_upload_without_version_record(self):
        import asyncio

        sess = store.create_session(self.current_user["id"], title="raw_inspect")
        upload = service.save_upload(self.current_user, sess["id"], _png_bytes((200, 180, 160)), "person.png")

        async def fake_vlm(purpose, payload, **kwargs):
            m = MagicMock()
            m.json.return_value = {"choices": [{"message": {"content": "一名亚洲年轻女性正面半身像"}}]}
            return m

        step = {"n": 0}
        async def sfn_check(messages, info):
            step["n"] += 1
            if step["n"] == 1:
                yield {
                    0: DeltaToolCall(
                        name="analyze_image",
                        json_args=json.dumps({"image_id": upload["id"], "question": "描述人物特征"}, ensure_ascii=False),
                        tool_call_id="call_vis_raw",
                    )
                }
            else:
                yield "已识别上传的人物照片。"

        async def _run():
            with (
                patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_check)),
                patch("backend.agent_v3.tools.vision.routed_chat_completion", fake_vlm),
                patch("backend.agent_v3.tools.vision.check_user_quota", lambda *a, **kw: None),
            ):
                return [c async for c in service.start_turn(self.current_user, sess, "帮我看看这张图", [upload])]

        chunks = asyncio.run(_run())
        self.assertTrue(any("turn.finished" in c for c in chunks))
        self.assertFalse(any("turn.failed" in c for c in chunks))

    def test_agent3_check_prices_prunes_paths_and_renders_cards(self):
        import asyncio
        import io
        import openpyxl
        from openpyxl.styles import PatternFill
        from PIL import Image
        from backend import price_check, shared_folders

        wb = openpyxl.Workbook()
        ws1 = wb.active
        ws1.title = "模块A"
        ws1.append(["模块", "款号", "商品名称", "吊牌价", "到手价"])
        ws1.append(["羽绒服", "SKU1", "轻薄羽绒服", 999, 599])
        ws1.append(["", "SKU2", "长款羽绒服", 1299, 799])
        ws1["E3"].fill = PatternFill("solid", fgColor="FFFF00")
        ws2 = wb.create_sheet("模块B")
        ws2.append(["模块", "款号", "商品名称", "吊牌价", "到手价"])
        ws2.append(["跑鞋", "SKU9", "竞速跑鞋", 899, 499])
        buf = io.BytesIO()
        wb.save(buf)

        share_root = self.root / "share_v3"
        (share_root / "模块A").mkdir(parents=True)
        (share_root / "模块B").mkdir(parents=True)
        (share_root / "0-导航").mkdir(parents=True)
        Image.new("RGB", (300, 300), "white").save(share_root / "模块A" / "羽绒服.jpg")
        Image.new("RGB", (300, 300), "gray").save(share_root / "模块A" / "卫衣.jpg")
        Image.new("RGB", (300, 300), "blue").save(share_root / "0-导航" / "nav.jpg")
        Image.new("RGB", (300, 300), "red").save(share_root / "模块B" / "跑鞋.jpg")
        (share_root / "铺品表.xlsx").write_bytes(buf.getvalue())

        sf_cfg = self.root / "shared_folders_v3.json"
        sf_cfg.write_text(json.dumps([{"name": "共享盘", "path": str(share_root), "aliases": ["Z:\\"]}]), encoding="utf-8")

        import hashlib

        sess = store.create_session(self.current_user["id"], title="price_prune_v3")
        ocr_digests = set()

        async def fake_ocr(data):
            ocr_digests.add(hashlib.md5(data).hexdigest())
            return [
                {"name": "轻薄羽绒服", "tag_price": "999", "price": "599"},
                {"name": "长款羽绒服", "tag_price": "1299", "price": "759"},  # 错价，触发复核与生成核对卡片
            ]

        async def fake_assign(folder, entries, catalog, others=None, dates=None):
            by_name = {g["name"]: g for g in catalog}
            return {rel: {"group": by_name.get("模块A / 羽绒服"), "start": 1, "reason": "test"} for rel, _ in entries}

        async def fake_prune_folders(_base, folders, _targets, _skipped):
            return {"模块B"}

        async def fake_prune_paths(_base, rel_paths, _targets, _skipped):
            return {"模块A/卫衣.jpg", "0-导航/nav.jpg"}

        captured_tool_return = {}
        step = {"n": 0}

        async def sfn_price(messages, info):
            step["n"] += 1
            if step["n"] == 1:
                yield {
                    0: DeltaToolCall(
                        name="check_prices",
                        json_args=json.dumps({"folder": "Z:\\", "colors": ["黄色"]}, ensure_ascii=False),
                        tool_call_id="call_chk_v3",
                    )
                }
            else:
                for m in messages:
                    for p in getattr(m, "parts", []):
                        if getattr(p, "tool_name", "") == "check_prices" and hasattr(p, "content"):
                            captured_tool_return["data"] = p.content
                yield "已完成标黄区域价格核对，发现 1 处价格差异。"

        async def _run():
            with (
                patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_price)),
                patch.object(shared_folders.settings, "shared_folders_path", sf_cfg),
                patch.object(price_check, "ocr_image", fake_ocr),
                patch.object(price_check, "assign_groups", fake_assign),
                patch.object(price_check, "prune_folders", fake_prune_folders),
                patch.object(price_check, "prune_image_paths", fake_prune_paths),
            ):
                return [c async for c in service.start_turn(self.current_user, sess, "帮我核对标黄区域价格", [])]

        chunks = asyncio.run(_run())
        joined = "\n".join(chunks)
        self.assertEqual(len(ocr_digests), 1)  # 4 张图剪枝后只对 1 张目标图做 OCR（含复核仍仅此 1 张）
        self.assertIn("共 4 张图，已排除无关目录/文件 3 张，准备识别 1 张", joined)
        summary = captured_tool_return.get("data") or {}
        self.assertEqual(summary.get("文件夹总图片数"), 4)
        self.assertEqual(summary.get("剪枝跳过图片数"), 3)
        self.assertEqual(summary.get("扫描图片数"), 1)
        self.assertEqual(summary.get("发现差异数"), 1)
        # 确认核对卡片确实生成成功（此前参数顺序反了会静默失败）
        self.assertEqual(len(summary.get("images") or []), 1)
        self.assertTrue(any("artifact.created" in c for c in chunks))

    def test_new_user_prompt_repairs_dangling_deferred_tool_call(self):
        import asyncio

        sess = store.create_session(self.current_user["id"], title="dangling_ask_user")

        async def sfn_ask(messages, info):
            yield {
                0: DeltaToolCall(
                    name="ask_user",
                    json_args=json.dumps({"question": "确认按 7 张生成吗？", "options": ["确认", "先做4张"]}, ensure_ascii=False),
                    tool_call_id="call_ask_pending",
                )
            }

        async def sfn_continue(messages, info):
            yield "好的，已接着刚才的方案继续推进。"

        async def _run():
            with patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_ask)):
                c1 = [c async for c in service.start_turn(self.current_user, sess, "帮我生成一套模卡", [])]
            # 模拟等待确认或恢复后中途重启导致历史末尾停在未闭合的 ask_user 调用，用户直接输入新消息“继续”
            reloaded = store.get_session(sess["id"], self.current_user["id"])
            assert reloaded is not None
            with patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_continue)):
                c2 = [c async for c in service.start_turn(self.current_user, reloaded, "继续", [])]
            return c1, c2

        c1, c2 = asyncio.run(_run())
        self.assertTrue(any("input.required" in c for c in c1))
        self.assertTrue(any("turn.finished" in c for c in c2))
        self.assertFalse(any("turn.failed" in c for c in c2))

    def test_ui_seq_stays_contiguous_across_trace_events_and_recovery_syncs_workspace(self):
        from backend.agent_v3 import receipts
        from backend.agent_v3.state import WorkflowPlanState, WorkflowStepState

        sess = store.create_session(self.current_user["id"], title="reconnect_seq")
        ws = SessionWorkspace(
            active_workflow=WorkflowPlanState(
                id="wf1",
                skill="model-card-set",
                scope="测试两格",
                constraints="冷灰背景",
                steps=[
                    WorkflowStepState(id="step_1", label="正面", aspect_ratio="3:4"),
                    WorkflowStepState(id="step_2", label="侧面", aspect_ratio="3:4"),
                ],
            )
        )
        store.save_session_state(sess["id"], workspace_json=ws.to_json())

        e1 = store.append_event(sess["id"], "t1", "turn.started", {"text": "hi"}, channel="ui")
        t1 = store.append_event(sess["id"], "t1", "workflow.planned", {"id": "wf1"}, channel="trace")
        e2 = store.append_event(sess["id"], "t1", "tool.started", {"call_id": "c1", "tool": "generate_image"}, channel="ui")
        t2 = store.append_event(sess["id"], "t1", "model.retry", {"hint": "internal"}, channel="trace")
        e3 = store.append_event(sess["id"], "t1", "turn.finished", {"text": "done"}, channel="ui")

        self.assertEqual([e1["seq"], e2["seq"], e3["seq"]], [1, 2, 3])
        self.assertEqual([t1["seq"], t2["seq"]], [0, 0])
        snap = store.session_snapshot(sess["id"], after_seq=1)
        self.assertEqual([e["seq"] for e in snap["events"]], [2, 3])
        all_evs = store.list_events(sess["id"], 0, channel=None)
        self.assertEqual([e["type"] for e in all_evs], ["turn.started", "workflow.planned", "tool.started", "model.retry", "turn.finished"])

        # 模拟重启后后台生图恢复完成并补回，workspace 自动同步步骤完成状态
        out_img = settings.output_path / "ai-images" / self.current_user["id"] / "2026-12-04" / "rec.png"
        out_img.parent.mkdir(parents=True, exist_ok=True)
        out_img.write_bytes(_png_bytes())
        fake_job = {
            "id": "job_rec_step1",
            "user_id": self.current_user["id"],
            "status": "done",
            "model": "gpt-image-2.6",
            "size": "3:4",
            "resolution": "1K",
            "image_url": f"/ai-images/{self.current_user['id']}/2026-12-04/rec.png",
            "request_meta": {
                "source": "agent3",
                "session_id": sess["id"],
                "turn_id": "t1",
                "tool_call_id": "c1",
                "label": "正面",
                "plan_step_id": "step_1",
                "execution_prompt": "正面冷灰棚拍",
            },
        }
        reg = receipts.create_job_artifact(fake_job, recovered=True)
        self.assertIsNotNone(reg)
        art, ev = reg
        self.assertEqual(ev["seq"], 4)  # 紧接 UI seq=3，完全连续
        reloaded = store.get_session_admin(sess["id"])
        ws_after = SessionWorkspace.from_json(reloaded["workspace_json"])
        self.assertEqual(ws_after.active_workflow.steps[0].status, "done")
        self.assertEqual(ws_after.active_workflow.steps[0].artifact_id, art["id"])
        self.assertEqual(ws_after.active_workflow.steps[1].status, "pending")
        self.assertIn(art["id"], ws_after.versions)

    def test_find_product_images_normalizes_chinese_asset_type(self):
        import asyncio
        from backend import outfit_change

        sess = store.create_session(self.current_user["id"], title="sku_chinese_type")
        fake_white = self.root / "ARMX006-1.jpg"
        fake_white.write_bytes(_png_bytes((240, 240, 240)))

        fake_assets = [
            {"id": "white:ARMX006-1.jpg", "asset_type": "white", "type_label": "白底图", "path": "ARMX006-1.jpg", "angle": "主图"},
            {"id": "png:ARMX006-1.png", "asset_type": "png", "type_label": "透明图", "path": "ARMX006-1.png", "angle": "主图"},
        ]

        captured = {}
        step = {"n": 0}

        async def sfn_lib(messages, info):
            step["n"] += 1
            if step["n"] == 1:
                yield {
                    0: DeltaToolCall(
                        name="find_product_images",
                        json_args=json.dumps({"sku": "ARMX006-1", "asset_type": "白底图", "show": True}, ensure_ascii=False),
                        tool_call_id="call_lib_cn",
                    )
                }
            else:
                for m in messages:
                    for p in getattr(m, "parts", []):
                        if getattr(p, "tool_name", "") == "find_product_images" and hasattr(p, "content"):
                            captured["ret"] = p.content
                yield "已取出 ARMX006-1 的白底图。"

        async def _run():
            with (
                patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_lib)),
                patch.object(outfit_change, "list_sku_assets", lambda sku: fake_assets),
                patch.object(outfit_change, "resolve_library_asset", lambda atype, rel: fake_white),
            ):
                return [c async for c in service.start_turn(self.current_user, sess, "取 ARMX006-1 白底图", [])]

        chunks = asyncio.run(_run())
        self.assertTrue(any("artifact.created" in c for c in chunks))
        self.assertEqual(len((captured.get("ret") or {}).get("images") or []), 1)

    def test_compaction_persists_matching_cursor_and_preserves_pending_tool_call_resume(self):
        import asyncio
        from pydantic_ai.messages import ModelMessagesTypeAdapter
        from backend.agent_v3 import context

        sess = store.create_session(self.current_user["id"], title="compaction_cursor")
        # 构造 10 轮历史消息（20 条 ModelMessage），超过 KEEP_RECENT_MESSAGES 触发压缩
        seed_msgs = []
        for i in range(10):
            seed_msgs.append(ModelRequest(parts=[UserPromptPart(content=f"历史问题 {i}：" + "详情" * 30)]))
            seed_msgs.append(ModelResponse(parts=[TextPart(content=f"历史回答 {i}：" + "方案" * 30)]))
        store.save_session_state(
            sess["id"],
            messages_json=ModelMessagesTypeAdapter.dump_json(seed_msgs).decode("utf-8"),
        )

        async def fake_summary_llm(*args, **kwargs):
            m = MagicMock()
            m.json.return_value = {"choices": [{"message": {"content": "此前已讨论 10 轮店铺设计偏好。"}}]}
            return m

        async def sfn_ask(messages, info):
            yield {
                0: DeltaToolCall(
                    name="ask_user",
                    json_args=json.dumps({"question": "要横版还是竖版？", "options": ["横版", "竖版"]}, ensure_ascii=False),
                    tool_call_id="call_compact_ask",
                )
            }

        seen_after_resume = []

        async def sfn_resumed(messages, info):
            seen_after_resume.append(list(messages))
            yield "好的，已按你选择的竖版完成处理。"

        seen_next_turn = []

        async def sfn_followup(messages, info):
            seen_next_turn.append(list(messages))
            yield "上一轮刚确认过按竖版处理，继续微调即可。"

        async def _run():
            with (
                patch.object(context, "COMPACT_TRIGGER_TOKENS", 1),
                patch.object(context, "KEEP_RECENT_MESSAGES", 4),
                patch.object(context, "routed_chat_completion", fake_summary_llm),
            ):
                s0 = store.get_session(sess["id"], self.current_user["id"])
                assert s0 is not None
                with patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_ask)):
                    c1 = [c async for c in service.start_turn(self.current_user, s0, "做个新款海报", [])]

                s1 = store.get_session(sess["id"], self.current_user["id"])
                assert s1 is not None
                upto_after_c1 = int(s1["compacted_upto"])
                hist_after_c1 = ModelMessagesTypeAdapter.validate_json(s1["messages_json"])
                # 实际切点必须大于 0，且完整保留了压缩前的前缀 + 新窗口（含末尾 ask_user）
                self.assertGreater(upto_after_c1, 0)
                self.assertEqual(s1["summary"], "此前已讨论 10 轮店铺设计偏好。")
                self.assertGreater(len(hist_after_c1), upto_after_c1)
                tail_parts = [p for m in hist_after_c1[upto_after_c1:] for p in m.parts]
                self.assertTrue(any(isinstance(p, ToolCallPart) and p.tool_call_id == "call_compact_ask" for p in tail_parts))

                # 恢复回答 ask_user：必须准确接上刚才的 tool call，绝不丢失或错位
                snap = store.session_snapshot(sess["id"], 0)
                waiting_id = snap["active_turn"]["id"]
                turn = store.get_turn(waiting_id, self.current_user["id"])
                assert turn is not None
                with patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_resumed)):
                    c2 = [c async for c in service.resume_turn(self.current_user, s1, turn, "竖版")]

                # 再开新一轮：必须能看到刚恢复完成的近期消息，而不是被旧/新游标错位跳过
                s2 = store.get_session(sess["id"], self.current_user["id"])
                assert s2 is not None
                with (
                    patch.object(context, "COMPACT_TRIGGER_TOKENS", 999999),
                    patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_followup)),
                ):
                    c3 = [c async for c in service.start_turn(self.current_user, s2, "再微调一下", [])]
                return c1, c2, c3

        c1, c2, c3 = asyncio.run(_run())
        self.assertTrue(any("input.required" in c for c in c1))
        self.assertTrue(any("turn.finished" in c for c in c2))
        self.assertFalse(any("turn.failed" in c for c in c2))
        self.assertTrue(any("turn.finished" in c for c in c3))
        # 验证第 3 轮模型收到的近期窗口里仍包含上一轮的回复内容
        followup_texts = [
            str(getattr(p, "content", ""))
            for m in seen_next_turn[0]
            for p in m.parts
        ]
        self.assertTrue(any("已按你选择的竖版完成处理" in t for t in followup_texts))

    def test_sse_disconnect_on_first_frame_and_answer_resume_still_completes_runner(self):
        import asyncio

        sess = store.create_session(self.current_user["id"], title="first_frame_drop")

        async def sfn_ask_slow(messages, info):
            await asyncio.sleep(0.05)
            yield {
                0: DeltaToolCall(
                    name="ask_user",
                    json_args=json.dumps({"question": "确认继续吗？", "options": ["确认"]}, ensure_ascii=False),
                    tool_call_id="call_drop_ask",
                )
            }

        async def sfn_finish_slow(messages, info):
            await asyncio.sleep(0.05)
            yield "首帧断线后后台依然顺利完成。"

        async def _run():
            # 1) start_turn：只读第 1 帧（turn.started）立刻断开 SSE
            with patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_ask_slow)):
                gen1 = service.start_turn(self.current_user, sess, "帮我生成海报", [])
                first_chunk = await anext(gen1)
                self.assertIn("turn.started", first_chunk)
                # 断开前 runner 必须已经注册在 _running 中，可随时取消
                snap_mid = store.session_snapshot(sess["id"], 0)
                t1_id = snap_mid["active_turn"]["id"]
                self.assertIn(t1_id, service._running)
                await gen1.aclose()
                # 等待独立 runner 自行完成并进入 waiting_user
                task1 = service._running.get(t1_id)
                if task1:
                    await task1
            t1_after = store.get_turn(t1_id, self.current_user["id"])
            assert t1_after is not None
            self.assertEqual(t1_after["status"], "waiting_user")

            # 2) resume_turn：只读第 1 帧（input.answered）立刻断开 SSE
            reloaded = store.get_session(sess["id"], self.current_user["id"])
            assert reloaded is not None
            with patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_finish_slow)):
                gen2 = service.resume_turn(self.current_user, reloaded, t1_after, "确认")
                ans_chunk = await anext(gen2)
                self.assertIn("input.answered", ans_chunk)
                self.assertIn(t1_id, service._running)
                await gen2.aclose()
                task2 = service._running.get(t1_id)
                if task2:
                    await task2
            t1_done = store.get_turn(t1_id, self.current_user["id"])
            assert t1_done is not None
            self.assertEqual(t1_done["status"], "done")
            # 轮次已正常结束，下一轮可以正常 claim，不会被永久锁死
            next_turn = service.claim_turn(self.current_user, reloaded, "再来一张")
            self.assertIsNotNone(next_turn)
            store.update_turn(next_turn["id"], status="done")

        asyncio.run(_run())

        # 3) 路由层启动失败回滚：claim 后 start_turn / resume_turn 抛错不能留下卡死的 running 轮次
        app = FastAPI()

        @app.middleware("http")
        async def _inject_user(request: Request, call_next):
            request.state.user = self.current_user
            return await call_next(request)

        app.include_router(routes.router)
        client = TestClient(app, raise_server_exceptions=False)

        with (
            patch.object(routes, "enforce_user_quota_http", lambda *a, **kw: None),
            patch.object(service, "start_turn", side_effect=RuntimeError("launch boom")),
        ):
            resp = client.post(f"/agent3/sessions/{sess['id']}/messages", data={"message": "测试启动异常"})
            self.assertEqual(resp.status_code, 500)
        snap_err = store.session_snapshot(sess["id"], 0)
        self.assertIsNone(snap_err["active_turn"])

        # answer 路由启动失败时必须把 waiting_user 恢复原状
        wt = store.claim_turn(sess["id"], self.current_user["id"], "待回答")
        assert wt is not None
        store.update_turn(wt["id"], status="waiting_user", pending={"call_id": "c_wait", "question": "q", "options": ["A"]})
        with (
            patch.object(routes, "enforce_user_quota_http", lambda *a, **kw: None),
            patch.object(service, "resume_turn", side_effect=RuntimeError("resume boom")),
        ):
            resp2 = client.post(f"/agent3/turns/{wt['id']}/answer", data={"answer": "A"})
            self.assertEqual(resp2.status_code, 500)
        wt_after = store.get_turn(wt["id"], self.current_user["id"])
        assert wt_after is not None
        self.assertEqual(wt_after["status"], "waiting_user")

    def test_upload_race_while_prior_turn_finishes_and_409_leaves_no_orphan_uploads(self):
        from pydantic_ai.messages import ModelMessagesTypeAdapter

        app = FastAPI()

        @app.middleware("http")
        async def _inject_user(request: Request, call_next):
            request.state.user = self.current_user
            return await call_next(request)

        app.include_router(routes.router)
        client = TestClient(app, raise_server_exceptions=False)

        sess = store.create_session(self.current_user["id"], title="concurrent_upload_race")
        # 模拟 A 轮先占用会话并在 B 读完初始 session、等待附件解析期间完成写回
        turn_a = store.claim_turn(sess["id"], self.current_user["id"], "上一轮需求")
        assert turn_a is not None

        orig_read_uploads = routes._read_uploads

        async def slow_read_uploads_while_a_finishes(images, files):
            res = await orig_read_uploads(images, files)
            # 此时 B 已走完 _session() 拿到了旧快照，尚未 claim；A 在此刻完成并写入历史与 workspace
            msgs_a = [
                ModelRequest(parts=[UserPromptPart(content="上一轮需求：品牌主色橙色")]),
                ModelResponse(parts=[TextPart(content="上一轮已保存橙色方案。")]),
            ]
            ws_a = SessionWorkspace(loaded_skills={"demo-skill": {"scripts": []}})
            store.save_session_state(
                sess["id"],
                messages_json=ModelMessagesTypeAdapter.dump_json(msgs_a).decode("utf-8"),
                workspace_json=ws_a.to_json(),
            )
            store.update_turn(turn_a["id"], status="done")
            return res

        seen_in_b = []

        async def sfn_b(messages, info):
            seen_in_b.append(list(messages))
            yield "收到新上传图，已接着上一轮的橙色方案继续。"

        with (
            patch.object(routes, "enforce_user_quota_http", lambda *a, **kw: None),
            patch.object(routes, "_read_uploads", slow_read_uploads_while_a_finishes),
            patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_b)),
        ):
            resp = client.post(
                f"/agent3/sessions/{sess['id']}/messages",
                data={"message": "接着改一下"},
                files=[("images", ("ref.png", _png_bytes(), "image/png"))],
            )
        self.assertEqual(resp.status_code, 200)
        self.assertIn("turn.finished", resp.text)
        # B 必须看到 A 刚写入的历史，且落盘后 A 的历史与 workspace 完整保留不被旧快照覆盖
        seen_texts = [str(getattr(p, "content", "")) for m in seen_in_b[0] for p in m.parts]
        self.assertTrue(any("上一轮已保存橙色方案" in t for t in seen_texts))
        after_s = store.get_session(sess["id"], self.current_user["id"])
        assert after_s is not None
        final_msgs = ModelMessagesTypeAdapter.validate_json(after_s["messages_json"])
        final_texts = [str(getattr(p, "content", "")) for m in final_msgs for p in m.parts]
        self.assertTrue(any("上一轮已保存橙色方案" in t for t in final_texts))
        self.assertTrue(any("已接着上一轮的橙色方案继续" in t for t in final_texts))
        ws_after = SessionWorkspace.from_json(after_s["workspace_json"])
        self.assertIn("demo-skill", ws_after.loaded_skills)

        # P2：409（会话忙碌 / 重复提交回答）绝不能落盘或写入会话素材表
        upload_dir = settings.output_path / "agent3-uploads" / self.current_user["id"] / sess["id"]
        before_arts = len(store.list_artifacts(sess["id"]))
        before_files = len(list(upload_dir.glob("*"))) if upload_dir.exists() else 0

        busy_turn = store.claim_turn(sess["id"], self.current_user["id"], "运行中")
        assert busy_turn is not None
        with patch.object(routes, "enforce_user_quota_http", lambda *a, **kw: None):
            r_busy = client.post(
                f"/agent3/sessions/{sess['id']}/messages",
                data={"message": "忙碌时误点发送"},
                files=[("images", ("dup.png", _png_bytes((20, 40, 60)), "image/png"))],
            )
            r_dup_ans = client.post(
                f"/agent3/turns/{busy_turn['id']}/answer",
                data={"answer": "重复回答"},
                files=[("images", ("dup2.png", _png_bytes((60, 40, 20)), "image/png"))],
            )
        self.assertEqual(r_busy.status_code, 409)
        self.assertEqual(r_dup_ans.status_code, 409)
        self.assertEqual(len(store.list_artifacts(sess["id"])), before_arts)
        self.assertEqual(len(list(upload_dir.glob("*"))) if upload_dir.exists() else 0, before_files)
        store.update_turn(busy_turn["id"], status="done")

        # claim 后启动失败时，本次刚写入的附件文件和素材记录也必须一并清理
        with (
            patch.object(routes, "enforce_user_quota_http", lambda *a, **kw: None),
            patch.object(service, "start_turn", side_effect=RuntimeError("launch fail")),
        ):
            r_fail = client.post(
                f"/agent3/sessions/{sess['id']}/messages",
                data={"message": "启动失败清理附件"},
                files=[("images", ("orphan.png", _png_bytes((90, 90, 90)), "image/png"))],
            )
        self.assertEqual(r_fail.status_code, 500)
        self.assertEqual(len(store.list_artifacts(sess["id"])), before_arts)
        self.assertEqual(len(list(upload_dir.glob("*"))) if upload_dir.exists() else 0, before_files)

        # P2 补充 1：save_upload 写盘后若 create_artifact 抛错，必须自动删除未入库文件
        with patch.object(store, "create_artifact", side_effect=RuntimeError("db fail")):
            with self.assertRaises(RuntimeError):
                service.save_upload(self.current_user, sess["id"], _png_bytes((11, 22, 33)), "uncommitted.png")
        self.assertEqual(len(list(upload_dir.glob("*"))) if upload_dir.exists() else 0, before_files)

        # P2 补充 2：启动失败时清理本次新建的角色参考图，但绝不删除已存在的复用角色参考图
        char_dir = settings.output_path / "ai-images" / self.current_user["id"] / "character-refs"
        existing_card = {"id": "card_old", "name": "旧角色", "gender": "女", "description": "desc", "images": [{"id": "ci_old"}]}
        new_card = {"id": "card_new", "name": "新角色", "gender": "男", "description": "desc2", "images": [{"id": "ci_new"}]}

        def fake_load_card_refs(cards_list):
            return [(_png_bytes((77, 88, 99)), f"{c['id']}.png") for c in cards_list]

        with patch.object(service, "load_card_refs", fake_load_card_refs):
            service.register_characters(self.current_user, sess["id"], [existing_card])
        old_char_arts = len(store.list_artifacts(sess["id"]))
        old_char_files = len(list(char_dir.glob("*"))) if char_dir.exists() else 0
        self.assertEqual(old_char_files, 1)

        with (
            patch.object(routes, "enforce_user_quota_http", lambda *a, **kw: None),
            patch.object(routes, "resolve_cards", lambda u, ids: [existing_card, new_card]),
            patch.object(service, "load_card_refs", fake_load_card_refs),
            patch.object(service, "start_turn", side_effect=RuntimeError("launch fail with chars")),
        ):
            r_char_fail = client.post(
                f"/agent3/sessions/{sess['id']}/messages",
                data={"message": "带角色卡启动失败", "character_ids": "card_old,card_new"},
            )
        self.assertEqual(r_char_fail.status_code, 500)
        # 新建的 card_new 角色参考已清理，而复用的 card_old 完好保留
        self.assertEqual(len(store.list_artifacts(sess["id"])), old_char_arts)
        self.assertEqual(len(list(char_dir.glob("*"))) if char_dir.exists() else 0, old_char_files)
        self.assertIn("ci_old", store.character_artifact_ids(sess["id"]))
        self.assertNotIn("ci_new", store.character_artifact_ids(sess["id"]))
    def test_agent2_retired_for_new_work_but_history_and_inflight_answers_remain(self):
        from backend.agent2 import routes as a2_routes, store as a2_store

        a2_store.init_tables()
        app = FastAPI()

        @app.middleware("http")
        async def _inject_user(request: Request, call_next):
            request.state.user = self.current_user
            return await call_next(request)

        app.include_router(a2_routes.router)
        client = TestClient(app, raise_server_exceptions=False)

        session = a2_store.create_session(self.current_user["id"])
        with patch.dict(os.environ, {"AGENT2_ALLOW_NEW_WORK": ""}, clear=False):
            # 新建会话与发新消息：拒绝（410）
            self.assertEqual(client.post("/agent2/sessions").status_code, 410)
            self.assertEqual(
                client.post(f"/agent2/sessions/{session['id']}/messages", data={"message": "新需求"}).status_code, 410
            )
            # 历史读取、列表、删除保持可用
            self.assertEqual(client.get("/agent2/sessions").status_code, 200)
            self.assertEqual(client.get(f"/agent2/sessions/{session['id']}").status_code, 200)

            # 切换前仍在等待回答的轮次允许收尾；超过 24 小时宽限期的拒绝
            retired_at = a2_store.retirement_time()
            with patch.object(a2_store.time, "time", lambda: retired_at - 60):
                old_turn = a2_store.claim_turn(session["id"], self.current_user["id"], "旧问题")
            assert old_turn is not None
            a2_store.update_turn(old_turn["id"], status="waiting_user", engine_state={"pending": {"call_id": "c1"}})
            with patch.object(a2_routes, "enforce_user_quota_http", lambda *a, **kw: None):
                with patch.object(a2_routes.time, "time", lambda: retired_at + 25 * 3600):
                    a2_store.init_tables()  # A restart/reload does not reopen the grace window.
                    self.assertEqual(a2_store.retirement_time(), retired_at)
                    self.assertEqual(client.post(f"/agent2/turns/{old_turn['id']}/answer", data={"answer": "好"}).status_code, 410)
                with patch.object(a2_routes.service, "resume_turn", return_value=self._empty_stream()):
                    self.assertEqual(client.post(f"/agent2/turns/{old_turn['id']}/answer", data={"answer": "好"}).status_code, 200)

            # A post-cutover turn (e.g. created while the emergency override was on)
            # cannot use the legacy answer endpoint after that override is off.
            post_session = a2_store.create_session(self.current_user["id"])
            post_turn = a2_store.claim_turn(post_session["id"], self.current_user["id"], "新问题")
            a2_store.update_turn(post_turn["id"], status="waiting_user")
            self.assertEqual(client.post(f"/agent2/turns/{post_turn['id']}/answer", data={"answer": "好"}).status_code, 410)

        # 应急开关可重新开放
        with patch.dict(os.environ, {"AGENT2_ALLOW_NEW_WORK": "1"}, clear=False):
            self.assertEqual(client.post("/agent2/sessions").status_code, 200)

    @staticmethod
    async def _empty_stream():
        if False:
            yield ""


if __name__ == "__main__":
    unittest.main()
