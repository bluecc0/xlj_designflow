import asyncio
import json
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import httpx

from backend.agent2 import engine, repair_policy, service, store
from backend.agent2.engine import Tool
from backend.agent2.reference_preflight import check_reference_roles, ROLE_OPTIONS
from backend.tests import test_agent2_engine as fixtures
from backend.tests.test_agent2_engine import FakeModel, _collect, _events


class GenerationInteractionTests(unittest.TestCase):
    setUp = fixtures.Agent2EngineTest.setUp
    tearDown = fixtures.Agent2EngineTest.tearDown
    _run = fixtures.Agent2EngineTest._run

    def test_count_and_continuation_cannot_finish_with_invented_receipts(self):
        for text in ['按上述修改要求生成4张', '你不用管这么多，继续生成', '重新生成']:
            with self.subTest(text=text):
                self.calls.clear()
                self.tools['analyze_image'] = Tool('analyze_image', '', {}, AsyncMock(return_value={'analysis': '徽章'}))
                events = self._run(FakeModel([
                    [('call', 'analyze_image', {})],
                    [('text', '本次只返回了1张，平台拦截，没有继续自动重做。')],
                    [('call', 'generate_image', {'images': [{'prompt': '原要求'}] * 4})],
                    [('text', '已生成4张。')]]), text)
                self.assertEqual(events[-1]['type'], 'turn.finished')
                self.assertEqual(len(self.calls), 1)
                self.assertIn('message.reset', [e['type'] for e in events])

    def test_second_creative_question_is_not_shown_and_generation_continues(self):
        events = self._run(FakeModel([[('call', 'ask_user', {'question': '做什么主题？'})]]), '做个海报')
        turn = store.get_turn(events[0]['turn_id'], 'u1')
        model = FakeModel([[('call', 'ask_user', {'question': '要什么比例和配色？'})],
                           [('call', 'generate_image', {'images': [{'prompt': '夏季促销海报'}]})],
                           [('text', '已生成，请查看。')]])
        with patch.object(service, 'model_factory', lambda: model):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, turn, '夏季促销，其余你定'))))
        self.assertNotIn('input.required', [e['type'] for e in resumed])
        self.assertEqual(resumed[-1]['type'], 'turn.finished')
        self.assertEqual(len(self.calls), 1)

    def test_second_positive_reference_option_resumes_legacy_and_typed_questions(self):
        for typed in [False, True]:
            with self.subTest(typed=typed):
                self.calls.clear()
                question = {'question': '用途是否保持？', 'options': ROLE_OPTIONS}
                if typed:
                    question['confirmation_type'] = 'reference_roles'

                async def reject(ctx, args):
                    ctx.state['submission_confirmation'] = question
                    return {'error': '用途待确认', 'clarification': question, 'submitted': False,
                            'code': 'submission_needs_confirmation'}

                original = self.tools['generate_image']
                self.tools['generate_image'] = Tool('generate_image', '', {}, reject)
                events = self._run(FakeModel([[('call', 'generate_image', {})]]), '生成1张男模图，参考图只取灯光')
                turn = store.get_turn(events[0]['turn_id'], 'u1')
                self.tools['generate_image'] = original
                model = FakeModel([[('call', 'generate_image', {'images': [{'prompt': '男模，参考灯光'}]})],
                                   [('text', '已生成。')]])
                with patch.object(service, 'model_factory', lambda: model):
                    resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, turn, ROLE_OPTIONS[1]))))
                self.assertEqual(resumed[-1]['type'], 'turn.finished')
                self.assertNotIn('input.required', [e['type'] for e in resumed])
                self.assertEqual(len(self.calls), 1)

    def test_short_contextual_adjustments_are_user_authorization_but_not_a_loop(self):
        for text in ['再密一点', '更亮一点', '雪花再加多一点', '去掉上面的篮球']:
            with self.subTest(text=text):
                state = {'current_request': text, 'outputs': {'older': {'label': '旧图'}, 'out': {'label': '雪景'}}}
                ctx = SimpleNamespace(state=state, session_id='s', turn_id='t')
                with patch.object(store, 'list_events', return_value=[]):
                    items = [{'repair_of': 'out'}]
                    self.assertIsNone(repair_policy.check(ctx, items, state['outputs']))
                    repair_policy.reserve(state, items)
                    self.assertIn('clarification', repair_policy.check(ctx, [{'repair_of': 'out'}], state['outputs']))
        for text in ['为什么雪花太密了？', '以后自动返修直到通过', '不要返修', '这张不错']:
            self.assertFalse(repair_policy.explicit_repair(text))

    def test_lookup_or_prompt_only_never_authorizes_generation(self):
        for text in ['生成4张的提示词写一下，不要生图', '不要重新生成', '我的图呢', '生成4张要多少钱？']:
            self.assertFalse(engine._needs_execution(text))


class AdvisoryTests(unittest.IsolatedAsyncioTestCase):
    async def test_after_one_question_user_roles_are_used_without_another_vlm_gate(self):
        complete = AsyncMock()
        result = await check_reference_roles(SimpleNamespace(state={'generation_questions': 1}),
            [{'text': '参考图1只参考灯光，目标是男模', 'uploads': [{'id': 'female'}]}],
            read_image=AsyncMock(), encode_image=None, complete=complete)
        self.assertIsNone(result)
        complete.assert_not_awaited()

    async def test_advisory_network_failure_is_not_a_generation_failure(self):
        complete = AsyncMock(side_effect=httpx.ReadTimeout('test'))
        result = await check_reference_roles(SimpleNamespace(state={}),
            [{'text': '参考图1是场景', 'uploads': [{'id': 'scene'}]}],
            read_image=lambda *a: (b'img', 'a.png'), encode_image=lambda *a: 'data:a', complete=complete)
        self.assertIsNone(result)
