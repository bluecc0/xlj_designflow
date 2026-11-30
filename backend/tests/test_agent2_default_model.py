from __future__ import annotations

import asyncio
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from backend import job_store, user_profile
from backend.agent2 import memory, prompts, service, store, tools
from backend.agent2.image_constraints import memory_model_preferences
from backend.config import settings


class Agent2DefaultModelPriorityTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.db_path = root / "jobs.db"
        self.mem_dir = root / "memory"
        self.patches = [
            patch.object(job_store, "_DB_PATH", self.db_path),
            patch.object(settings, "user_memory_path", self.mem_dir),
        ]
        for p in self.patches:
            p.start()
        job_store.init_db()
        user_profile.init_user_profile_tables()
        store.init_tables()

    def tearDown(self):
        for p in reversed(self.patches):
            p.stop()
        self.tmp.cleanup()

    def _run_generate(self, user_id: str, turn_text: str, tool_args: dict) -> list[str]:
        session = store.create_session(user_id, title="test")
        turn = store.claim_turn(session["id"], user_id, turn_text)
        store.append_event(session["id"], turn["id"], "turn.started", {"text": turn_text, "uploads": []})
        ctx = SimpleNamespace(
            user={"id": user_id, "username": "tester"},
            session_id=session["id"],
            turn_id=turn["id"],
            call_id="call_1",
            state={"request": turn_text},
            emit=AsyncMock(),
        )
        captured: list[str] = []

        async def fake_generate_one(_ctx, idx, item, *, model, **_kw):
            captured.append(model)
            return {"index": idx, "label": item.get("label") or "", "id": f"img_{idx}", "url": f"/ai-images/{idx}.png", "model": model}

        with patch.object(tools, "_generate_one", side_effect=fake_generate_one), \
             patch.object(tools, "check_submission", return_value=None):
            result = asyncio.run(tools._generate_image(ctx, tool_args, lambda: None))
        self.assertNotIn("error", result, f"unexpected error: {result}")
        return captured

    def test_personal_default_model_applies_when_no_memory_or_turn_override(self):
        user_profile.save_preferences("u1", {"default_model": "nano-banana-pro"})
        self.assertEqual(tools.resolve_default_image_model("u1"), "nano-banana-pro")
        used = self._run_generate("u1", "帮我生成一张跑鞋海报", {"images": [{"prompt": "跑鞋海报"}]})
        self.assertEqual(used, ["nano-banana-pro"])

    def test_memory_preferred_model_overrides_personal_default_model(self):
        user_profile.save_preferences("u1", {"default_model": "nano-banana-pro"})
        memory.add_memory("u1", "生图时优先使用即梦", kind="preference")
        self.assertEqual(tools.resolve_default_image_model("u1"), "seedream-5-5")
        used = self._run_generate("u1", "帮我生成一张夏季饮品海报", {"images": [{"prompt": "夏季饮品海报"}]})
        self.assertEqual(used, ["seedream-5-5"])

    def test_turn_explicit_model_overrides_both_memory_and_personal_default(self):
        user_profile.save_preferences("u1", {"default_model": "nano-banana-pro"})
        memory.add_memory("u1", "默认优先使用即梦出图", kind="preference")
        used = self._run_generate("u1", "用 GPT Image 2 生成一张咖啡海报", {"images": [{"prompt": "咖啡海报"}]})
        self.assertEqual(used, ["gpt-image-2"])

    def test_memory_prohibition_blocks_personal_default_model(self):
        user_profile.save_preferences("u1", {"default_model": "nano-banana-pro"})
        memory.add_memory("u1", "不要用 Nano Banana Pro", kind="preference")
        self.assertEqual(tools.resolve_default_image_model("u1"), tools.DEFAULT_IMAGE_MODEL)
        used = self._run_generate("u1", "帮我画一张零食海报", {"images": [{"prompt": "零食海报"}]})
        self.assertEqual(used, ["gpt-image-2.6"])

    def test_forbidden_default_model_returns_error_instead_of_bypassing(self):
        # 个人默认仍为 gpt-image-2.6，且记忆明确禁用 gpt-image-2.6：不得绕过禁用回退到同一模型
        memory.add_memory("u1", "不要用 GPT Image 2.6", kind="preference")
        self.assertIsNone(tools.resolve_default_image_model("u1"))

        session = store.create_session("u1", title="test-forbid")
        turn = store.claim_turn(session["id"], "u1", "帮我画一张商品海报")
        store.append_event(session["id"], turn["id"], "turn.started", {"text": "帮我画一张商品海报", "uploads": []})
        ctx = SimpleNamespace(
            user={"id": "u1", "username": "tester"},
            session_id=session["id"],
            turn_id=turn["id"],
            call_id="call_forbid",
            state={"request": "帮我画一张商品海报"},
            emit=AsyncMock(),
        )
        called = False

        async def should_not_run(*_a, **_kw):
            nonlocal called
            called = True
            return {}

        with patch.object(tools, "_generate_one", side_effect=should_not_run), \
             patch.object(tools, "check_submission", return_value=None):
            result = asyncio.run(tools._generate_image(ctx, {"images": [{"prompt": "商品海报"}]}, lambda: None))
        self.assertFalse(called, "forbidden default model must never be submitted")
        self.assertIn("error", result)
        self.assertIn("gpt-image-2.6", result["error"])

        # 显式指定未禁用的模型仍可正常生成
        used = self._run_generate("u1", "帮我画一张商品海报", {"model": "nano-banana-pro", "images": [{"prompt": "商品海报"}]})
        self.assertEqual(used, ["nano-banana-pro"])

    def test_conditional_prohibition_does_not_become_global_forbidden(self):
        user_profile.save_preferences("u1", {"default_model": "nano-banana-pro"})
        memory.add_memory("u1", "做人物海报时不要用 Nano Banana Pro", kind="preference")
        memory.add_memory("u1", "如果画人像，不要用即梦", kind="preference")
        preferred, forbidden = memory_model_preferences(memory.list_memories("u1"))
        self.assertIsNone(preferred)
        self.assertEqual(forbidden, set())
        self.assertEqual(tools.resolve_default_image_model("u1"), "nano-banana-pro")
        used = self._run_generate("u1", "帮我画一张商品海报", {"images": [{"prompt": "商品海报"}]})
        self.assertEqual(used, ["nano-banana-pro"])

    def test_conditional_and_fact_memories_do_not_hijack_global_default(self):
        entries = [
            {"kind": "fact", "content": "店铺以前默认用过即梦", "updated_at": 1},
            {"kind": "preference", "content": "做人像海报时优先用 Nano Banana Pro", "updated_at": 2},
            {"kind": "preference", "content": "人物用 Nano Banana Pro，商品用 GPT Image 2.6", "updated_at": 3},
        ]
        preferred, forbidden = memory_model_preferences(entries)
        self.assertIsNone(preferred)
        self.assertEqual(forbidden, set())

    def test_newer_memory_overrides_older_memory_preference(self):
        entries = [
            {"kind": "preference", "content": "优先使用 Nano Banana Pro", "created_at": 1, "updated_at": 1},
            {"kind": "preference", "content": "以后生图默认用 Nano Banana 2.1", "created_at": 2, "updated_at": 2},
        ]
        preferred, forbidden = memory_model_preferences(entries)
        self.assertEqual(preferred, "nano-banana-2.1")
        self.assertEqual(forbidden, set())

        entries.append({"kind": "preference", "content": "不要用 Nano Banana 2.1", "created_at": 3, "updated_at": 3})
        preferred2, forbidden2 = memory_model_preferences(entries)
        self.assertIsNone(preferred2)
        self.assertIn("nano-banana-2.1", forbidden2)

    def test_system_prompt_injects_personal_default_and_memory_precedence_note(self):
        user_profile.save_preferences("u1", {"default_model": "nano-banana-pro"})
        with patch.object(prompts, "list_agent_skills", lambda *a: []):
            prompt_pref_only = service._build_turn_system_prompt(None, "u1")
            self.assertIn("默认生图模型：nano-banana-pro", prompt_pref_only)
            self.assertIn("自动使用它", prompt_pref_only)

            memory.add_memory("u1", "生图优先使用 Seedream 5.5", kind="preference")
            prompt_with_mem = service._build_turn_system_prompt(None, "u1")
            self.assertIn("默认生图模型：nano-banana-pro", prompt_with_mem)
            self.assertIn("已指定优先使用 seedream-5-5", prompt_with_mem)
            self.assertIn("记忆优先级高于个人中心设置", prompt_with_mem)


if __name__ == "__main__":
    unittest.main()
