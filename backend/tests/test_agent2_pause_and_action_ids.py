import asyncio
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from backend.agent2 import service, store, tools
from backend.tests import test_agent2_engine as fixtures
from backend.tests.test_agent2_engine import FakeModel, _collect, _events


class ActionPackIdTests(unittest.IsolatedAsyncioTestCase):
    async def _run_script(self, selector, packs, script="scripts/build_prompt_context.py"):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "references").mkdir()
            (root / "references/action-packs.json").write_text(
                json.dumps({"action_packs": packs}), encoding="utf-8")
            skill = SimpleNamespace(name="kids-lookbook", source_path=root)
            ctx = SimpleNamespace(user={"id": "test"})
            args = {"name": skill.name, "script": script,
                    "args": ["--id", selector, "--scene", "用户指定的场景"]}
            with patch.object(tools, "_load_skill", return_value=skill), \
                 patch.object(tools, "allowed_scripts", return_value=["scripts/build_prompt_context.py"]), \
                 patch.object(tools, "image_output_scripts", return_value=[]), \
                 patch.object(tools, "_run_skill_script", return_value={"exit_code": 0, "output": "ok"}) as run:
                result = await tools.run_skill_script(ctx, args)
            self.assertEqual(args["args"][1], selector)
            return result, run

    async def test_short_asset_id_resolves_to_complete_pack_id(self):
        result, run = await self._run_script("0011", [{"asset_id": "0011", "id": "0011_11"}])
        self.assertNotIn("error", result)
        self.assertEqual(run.call_args.args[2][1], "0011_11")

    async def test_dotted_script_alias_also_resolves_the_id(self):
        result, run = await self._run_script("0289", [{"asset_id": "0289", "id": "0289_289"}],
                                             "scripts.build_prompt_context.py")
        self.assertNotIn("error", result)
        self.assertEqual(run.call_args.args[1:3], ("scripts/build_prompt_context.py",
                                                 ["--id", "0289_289", "--scene", "用户指定的场景"]))

    async def test_complete_id_is_preserved(self):
        result, run = await self._run_script("0011_11", [{"asset_id": "0011", "id": "0011_11"}])
        self.assertNotIn("error", result)
        self.assertEqual(run.call_args.args[2][1], "0011_11")

    async def test_ambiguous_asset_id_is_not_guessed(self):
        result, run = await self._run_script("0011", [{"asset_id": "0011", "id": "first"},
                                                     {"asset_id": "0011", "id": "second"}])
        self.assertIn("error", result)
        run.assert_not_called()


class PauseAnswerTests(unittest.TestCase):
    setUp = fixtures.Agent2EngineTest.setUp
    tearDown = fixtures.Agent2EngineTest.tearDown
    _run = fixtures.Agent2EngineTest._run

    def test_pause_answer_finishes_without_model_or_paid_execution(self):
        events = self._run(FakeModel([[('call', 'ask_user', {
            'question': '继续六张还是先暂停？', 'options': ['继续六张', '暂停，等动作库问题处理后再做6张']})]]),
            "生成6张lookbook")
        turn = store.get_turn(events[-1]["turn_id"], "u1")
        with patch.object(service, "model_factory") as model:
            resumed = _events(asyncio.run(_collect(service.resume_turn(
                self.user, self.session, turn, "暂停，等动作库问题处理后再做6张"))))
        self.assertEqual(resumed[-1]["type"], "turn.finished")
        self.assertIn("已暂停", resumed[-1]["payload"]["text"])
        self.assertEqual([event["type"] for event in resumed], ["input.answered", "message.delta", "turn.finished"])
        model.assert_not_called()
        self.assertEqual(self.calls, [])
        self.assertEqual(store.get_turn(turn["id"], "u1")["status"], "done")
        self.assertIsNone(store.get_active_turn(self.session["id"]))
        saved = store.load_session_messages(store.get_session(self.session["id"], "u1"))
        self.assertIn("已暂停", saved[-1]["content"])

    def test_negated_pause_does_not_cancel_generation(self):
        events = self._run(FakeModel([[('call', 'ask_user', {'question': '继续还是暂停？'})]]), "生成1张图")
        turn = store.get_turn(events[-1]["turn_id"], "u1")
        model = FakeModel([[('call', 'generate_image', {'images': [{'prompt': '原定方案'}]})], [('text', '已生成')]])
        with patch.object(service, "model_factory", return_value=model):
            resumed = _events(asyncio.run(_collect(service.resume_turn(
                self.user, self.session, turn, "不暂停，继续生成"))))
        self.assertEqual(resumed[-1]["type"], "turn.finished")
        self.assertEqual(len(self.calls), 1)
