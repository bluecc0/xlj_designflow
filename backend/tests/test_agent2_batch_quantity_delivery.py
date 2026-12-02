"""Regressions for group quantities and partial delivery after preflight rejection."""
import json
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from backend import job_store
from backend.agent2 import store, tools, user_facing
from backend.agent2.image_constraints import requested_image_count
from backend.tests import test_agent2_engine as fixtures
from backend.tests.test_agent2_engine import FakeModel


GROUP_REQUEST = (
    "去掉低版，只生成高/中版楼层，高版高度不要超过首页KV高度，"
    "然后再分别各出2张，调用Nano Banana Pro模型"
)


class GroupQuantityTests(unittest.IsolatedAsyncioTestCase):
    def test_per_group_quantity_is_not_a_total(self):
        for request in [GROUP_REQUEST, "每组生成2张", "分别生成两张", "各出2张"]:
            with self.subTest(request=request):
                self.assertIsNone(requested_image_count(request))

    def test_explicit_total_survives_a_later_group_quantity(self):
        self.assertEqual(requested_image_count("总共生成4张，高中两组各出2张"), 4)
        self.assertEqual(requested_image_count("生成2张海报，图片8是人物，比例3:4"), 2)

    async def _submit(self, request, count):
        ctx = SimpleNamespace(user={"id": "test"}, session_id="s", turn_id="t", state={})
        events = [{"turn_id": "t", "type": "turn.started", "payload": {"text": request}}]

        async def generate(ctx, index, item, **kwargs):
            return {"id": f"img_output_{index}", "index": index, "label": item["label"]}

        with patch.object(store, "list_events", return_value=events), \
             patch.object(store, "turn_characters", return_value=[]), \
             patch.object(tools, "check_reference_roles", AsyncMock(return_value=None)), \
             patch.object(tools, "check_submission", AsyncMock(return_value=None)), \
             patch.object(tools, "_generate_one", AsyncMock(side_effect=generate)) as paid:
            result = await tools.generate_image(ctx, {
                "model": "nano-banana-pro", "aspect_ratio": "3:4", "resolution": "1K",
                "images": [{"label": label, "prompt": "仅在灰区设计楼层，其他区域不变"}
                           for label in ["高版A", "高版B", "中版A", "中版B"][:count]],
            })
        return result, ctx.state, paid.await_count

    async def test_actual_four_item_submission_is_not_capped_at_two(self):
        result, state, calls = await self._submit(GROUP_REQUEST, 4)
        self.assertNotIn("error", result)
        self.assertEqual([item["label"] for item in result["images"]], ["高版A", "高版B", "中版A", "中版B"])
        self.assertEqual((state["images"], calls), (4, 4))

    async def test_explicit_total_still_blocks_over_submission(self):
        result, state, calls = await self._submit("总共生成2张海报", 4)
        self.assertEqual((result.get("submitted"), calls, state["images"]), (False, 0, 0))


class PartialDeliveryTests(unittest.TestCase):
    setUp = fixtures.Agent2EngineTest.setUp
    tearDown = fixtures.Agent2EngineTest.tearDown
    _run = fixtures.Agent2EngineTest._run
    _durable_image_tools = fixtures.Agent2EngineTest._durable_image_tools

    def test_four_grouped_outputs_complete_through_durable_jobs(self):
        image = Path(self.tmp.name) / "out.png"
        image.write_bytes(b"png")
        patches, executed = self._durable_image_tools(image)
        model = FakeModel([
            [("call", "generate_image", {
                "model": "nano-banana-pro", "aspect_ratio": "3:4", "resolution": "1K",
                "images": [{"label": label, "prompt": "在灰色区域设计楼层"}
                           for label in ["高版A", "高版B", "中版A", "中版B"]],
            })],
            [("text", "高版和中版各两张已生成，请查看结果。")],
        ])
        with patches[0], patches[1], patches[2]:
            events = self._run(model, GROUP_REQUEST)
        self.assertEqual(events[-1]["type"], "turn.finished")
        self.assertNotIn("input.required", [event["type"] for event in events])
        self.assertEqual(len(executed), 4)
        self.assertEqual(len([event for event in events if event["type"] == "artifact.created"]), 4)
        self.assertTrue(all(job_store.load_ai_image_job(job["id"])["status"] == "done" for job in executed))
        self.assertTrue(all(job["model"] == "nano-banana-pro" for job in executed))

    def test_rejection_limit_preserves_two_durable_outputs(self):
        image = Path(self.tmp.name) / "out.png"
        image.write_bytes(b"png")
        patches, executed = self._durable_image_tools(image)
        model = FakeModel([
            [("call", "generate_image", {"model": "nano-banana-pro", "images": [
                {"label": "高版A", "prompt": "高版楼层"}, {"label": "高版B", "prompt": "高版楼层"}]})],
            *[[("call", "generate_image", {"resolution": "8K", "images": [{"prompt": "中版楼层"}]})]
              for _ in range(6)],
        ])
        with patches[0], patches[1], patches[2]:
            events = self._run(model, "生成4张楼层方案图")
        self.assertEqual(events[-1]["type"], "turn.failed")
        message = user_facing.sanitize_turn_error(events[-1]["payload"]["message"])
        self.assertIn("已生成 2 张", message)
        self.assertNotIn("尚未提交", message)
        self.assertEqual(len(executed), 2)
        self.assertEqual(len([event for event in events if event["type"] == "artifact.created"]), 2)
        self.assertTrue(all(job_store.load_ai_image_job(job["id"])["status"] == "done" for job in executed))

    def _exhaust_corrections(self, *, delivered=False, runtime_failure=False):
        calls = []

        async def generate(ctx, args):
            calls.append(args)
            if len(calls) == 1 and delivered:
                return {"images": [{"id": "img_existing_a"}, {"id": "img_existing_b"}]}
            if len(calls) == 1 and runtime_failure:
                return {"error": "上游请求状态暂时无法确认"}
            return {"error": "本次参数未通过检查", "code": "submission_rejected",
                    "submitted": False, "retryable": True}

        self.tools["generate_image"].handler = generate
        steps = []
        if delivered or runtime_failure:
            steps.append([("call", "generate_image", {"images": [{"prompt": "高版A"}, {"prompt": "高版B"}]})])
        steps.append([("call", "generate_image", {"images": [{"prompt": "中版A"}, {"prompt": "中版B"}]})])
        steps += [[("text", "剩余方案无法提交。")]] * 3
        events = self._run(FakeModel(steps), "生成4张楼层方案图")
        self.assertEqual(events[-1]["type"], "turn.failed")
        error = events[-1]["payload"]["message"]
        return error, user_facing.sanitize_turn_error(error), calls

    def test_two_delivered_images_are_reported_without_retrying_batch(self):
        error, visible, calls = self._exhaust_corrections(delivered=True)
        self.assertIn("已生成 2 张", error)
        self.assertIn("已生成 2 张", visible)
        self.assertNotIn("尚未提交", visible)
        self.assertNotIn("重试", visible)
        self.assertEqual(len(calls), 2)
        session = store.get_session(self.session["id"], "u1")
        messages = json.dumps(store.load_session_messages(session))
        self.assertIn("img_existing_a", messages)
        self.assertIn("img_existing_b", messages)

    def test_zero_submission_does_not_claim_delivery(self):
        error, visible, calls = self._exhaust_corrections()
        self.assertIn("尚未提交", error)
        self.assertNotIn("已生成", visible)
        self.assertEqual(len(calls), 1)

    def test_unknown_previous_request_is_not_described_as_unsubmitted(self):
        error, visible, calls = self._exhaust_corrections(runtime_failure=True)
        self.assertNotIn("尚未提交", error)
        self.assertIn("核对已有任务状态", visible)
        self.assertNotIn("重试", visible)
        self.assertEqual(len(calls), 2)
