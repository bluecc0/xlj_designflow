"""Tests for unlimited per-turn image generation, per-model concurrency=4 queueing, and >6 reminder prompt."""
from __future__ import annotations

import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from backend.agent2 import prompts, store, tools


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
            if delay == tools.MODEL_QUEUE_DELAY_SECONDS:
                sleep_calls.append(delay)
            await real_sleep(0)

        def fake_save_job(**kwargs):
            jobs[kwargs["job_id"]] = {"id": kwargs["job_id"], "status": "processing", "progress": 0}

        async def fake_execute(_runner, job_id: str, **_kwargs):
            nonlocal active, peak
            active += 1
            peak = max(peak, active)
            try:
                await real_sleep(0.03)
                jobs[job_id]["status"] = "done"
                jobs[job_id]["image_url"] = f"/ai-images/{job_id}.png"
            finally:
                active -= 1

        ctx = SimpleNamespace(
            user={"id": "u1", "username": "tester"},
            session_id="s1",
            turn_id="t1",
            call_id="c1",
            state={},
            emit=AsyncMock(),
            publish=None,
        )
        fake_main = SimpleNamespace(_execute_ai_image_background=object())

        with patch.object(store, "list_events", return_value=[]), \
             patch.object(store, "turn_characters", return_value=[]), \
             patch.object(tools, "MODEL_QUEUE_DELAY_SECONDS", 0.05), \
             patch.object(tools, "JOB_POLL_SECONDS", 0.01), \
             patch.object(tools, "_main", return_value=fake_main), \
             patch.object(tools, "save_ai_image_job", side_effect=fake_save_job), \
             patch.object(tools, "load_ai_image_job", side_effect=lambda jid: jobs[jid]), \
             patch.object(tools, "execute_image_job", side_effect=fake_execute), \
             patch.object(tools, "create_job_artifact", side_effect=lambda j: ({"id": f"art_{j['id']}", "url": "/u"}, {})), \
             patch.object(tools.asyncio, "sleep", side_effect=fake_sleep):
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
            jobs[kwargs["job_id"]] = {"id": kwargs["job_id"], "status": "processing", "model": kwargs["model"]}

        async def fake_execute(_runner, job_id: str, **_kwargs):
            nonlocal total_active, total_peak
            model = jobs[job_id]["model"]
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

        ctx = SimpleNamespace(
            user={"id": "u1", "username": "tester"},
            session_id="s1",
            turn_id="t1",
            call_id="c1",
            state={},
            emit=AsyncMock(),
            publish=None,
        )
        fake_main = SimpleNamespace(_execute_ai_image_background=object())

        with patch.object(store, "list_events", return_value=[]), \
             patch.object(store, "turn_characters", return_value=[]), \
             patch.object(tools, "MODEL_QUEUE_DELAY_SECONDS", 0.0), \
             patch.object(tools, "JOB_POLL_SECONDS", 0.01), \
             patch.object(tools, "_main", return_value=fake_main), \
             patch.object(tools, "save_ai_image_job", side_effect=fake_save_job), \
             patch.object(tools, "load_ai_image_job", side_effect=lambda jid: jobs[jid]), \
             patch.object(tools, "execute_image_job", side_effect=fake_execute), \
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

    def test_prompt_reminds_over_6_images_and_has_no_12_image_cap(self) -> None:
        self.assertIn("本轮任务计划生成", prompts.SYSTEM_PROMPT)
        self.assertNotIn("一轮最多 12 张", prompts.SYSTEM_PROMPT)


if __name__ == "__main__":
    unittest.main()
