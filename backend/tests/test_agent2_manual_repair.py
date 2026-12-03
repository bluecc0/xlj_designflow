import asyncio
import json
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from backend.agent2 import execution_state, repair_policy, service, store, tools
from backend.agent2.engine import Tool
from backend.tests import test_agent2_execution_regressions as fixtures
from backend.tests import test_agent2_engine as engine_fixtures
from backend.tests.test_agent2_engine import FakeModel, _collect, _events


class ManualRepairTests(unittest.IsolatedAsyncioTestCase):
    setUp = fixtures.SubmissionRegressionTests.setUp

    def output(self):
        self.ctx.state.update(images=1, skill_repair_limit=2,
            outputs={'out': {'label': '正面头像', 'reference_image_ids': ['original']}},
            inspections={'out': {'status': 'fail', 'analysis': '额前有飞丝', 'issues': []}})

    async def submit(self, paid, text, seq=1, target='out'):
        events = [{'seq': seq, 'turn_id': 't', 'type': 'input.answered', 'payload': {'answer': text}}]
        with patch.object(store, 'list_events', return_value=events), patch.object(tools, '_generate_one', paid):
            return await tools.generate_image(self.ctx, {'images': [{'prompt': '整理发丝', 'repair_of': target,
                                                                       'reference_image_ids': ['original']}]})

    async def test_failed_inspection_never_authorizes_automatic_repair(self):
        self.output()
        paid = AsyncMock()
        result = await self.submit(paid, '帮我生成一套模卡')
        paid.assert_not_awaited()
        self.assertEqual(result['clarification']['repair_image_ids'], ['out'])
        self.assertIn('额前有飞丝', result['clarification']['question'])

    async def test_explicit_user_repair_allowed_without_visual_fail(self):
        self.output()
        self.ctx.state['inspections']['out']['status'] = 'uncertain'
        paid = AsyncMock(return_value={'id': 'fixed', 'index': 0})
        result = await self.submit(paid, '正面头像改一下，别改变五官')
        self.assertNotIn('error', result)
        paid.assert_awaited_once()

    async def test_diagnosis_followed_by_explicit_repair_is_not_read_only(self):
        self.output()
        paid = AsyncMock(return_value={'id': 'fixed', 'index': 0})
        result = await self.submit(paid, '为什么头发有问题？返修正面头像')
        self.assertNotIn('error', result)
        paid.assert_awaited_once()

    async def test_one_user_action_cannot_be_reused_for_an_autonomous_loop(self):
        self.output()
        paid = AsyncMock(return_value={'id': 'fixed', 'index': 0})
        first = await self.submit(paid, '返修正面头像')
        self.assertNotIn('error', first)
        self.ctx.state.pop('submission_confirmation', None)
        second = await self.submit(paid, '返修正面头像')
        self.assertIn('clarification', second)
        self.assertEqual(paid.await_count, 1)

    async def test_repeated_user_actions_survive_restart_without_lifetime_cap(self):
        self.output()
        paid = AsyncMock(side_effect=[{'id': 'fixed'+str(i), 'index': 0} for i in range(6)])
        for seq in range(1, 7):
            self.ctx.state = execution_state.restore(execution_state.snapshot(self.ctx.state))
            result = await self.submit(paid, '再返修正面头像，整理发丝', seq=seq)
            self.assertNotIn('error', result)
        self.assertEqual(paid.await_count, 6)

    async def test_four_different_views_sharing_refs_are_not_repairs(self):
        self.output()
        self.ctx.state['skill_reference_generations'] = {('original',): 100}
        paid = AsyncMock(side_effect=[{'id': 'view'+str(i), 'index': i} for i in range(4)])
        with patch.object(tools, '_generate_one', paid):
            result = await tools.generate_image(self.ctx, {'images': [
                {'prompt': label, 'label': label, 'reference_image_ids': ['original']}
                for label in ['主视觉半身', '左侧头像', '右侧头像', '纯侧面头像']]})
        self.assertNotIn('error', result)
        self.assertEqual(paid.await_count, 4)

    async def test_consent_cannot_be_used_for_another_output(self):
        self.output()
        self.ctx.state['outputs']['other'] = {'label': '侧面头像', 'reference_image_ids': ['original']}
        paid = AsyncMock()
        result = await self.submit(paid, '返修侧面头像')
        paid.assert_not_awaited()
        self.assertIn('clarification', result)

    async def test_why_question_and_standing_permission_do_not_authorize_repair(self):
        for text in ['为什么生成了3张？', '为什么又返修？', '不要返修', '以后自动返修直到通过']:
            with self.subTest(text=text):
                self.output()
                self.ctx.state.pop('submission_confirmation', None)
                paid = AsyncMock()
                await self.submit(paid, text)
                paid.assert_not_awaited()

    async def test_user_can_repair_an_older_output_in_same_session(self):
        self.ctx.state.update(request='返修正面头像', current_request='返修正面头像')
        artifact = {'session_id': 's', 'kind': 'image', 'label': '正面头像',
                    'meta': {'reference_image_ids': ['original']}}
        paid = AsyncMock(return_value={'id': 'fixed', 'index': 0})
        with patch.object(store, 'get_artifact', return_value=artifact):
            result = await self.submit(paid, '返修正面头像')
        self.assertNotIn('error', result)
        paid.assert_awaited_once()

    async def test_other_session_output_cannot_be_repaired(self):
        paid = AsyncMock()
        with patch.object(store, 'get_artifact', return_value={'session_id': 'other', 'kind': 'image'}):
            result = await self.submit(paid, '返修正面头像')
        self.assertIn('error', result)
        paid.assert_not_awaited()


class FollowupInteractionTests(unittest.TestCase):
    setUp = engine_fixtures.Agent2EngineTest.setUp
    tearDown = engine_fixtures.Agent2EngineTest.tearDown
    _run = engine_fixtures.Agent2EngineTest._run

    def test_admin_why_question_is_answered_and_pending_choice_survives(self):
        async def blocked(ctx, args):
            ctx.state.update(submission_blocked=True, images=3, generated_ids=['a', 'b', 'c'])
            return {'error': '旧版共享参考图计数误拦截', 'submitted': False, 'code': 'submission_rejected'}
        self.tools['generate_image'] = Tool('generate_image', '', {}, blocked)
        events = self._run(FakeModel([[('call', 'generate_image', {})],
            [('call', 'ask_user', {'question': '是否继续剩余5张？', 'options': ['继续', '暂停']})]]),
            '帮我生成一套模卡')
        turn = store.get_turn(events[0]['turn_id'], 'u1')
        paid = AsyncMock()
        self.tools['generate_image'] = Tool('generate_image', '', {}, paid)
        explanation = '3张包括正面头像、该头像的返修版和主视觉，实际是两个镜头；其余5张尚未生成。'
        # Even if the model mistakenly calls generate, the latest diagnostic intent wins.
        model = FakeModel([[('call', 'generate_image', {})], [('text', explanation)]])
        with patch.object(service, 'model_factory', lambda: model):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, turn,
                                                                       '为什么生成了 3 张？'))))
        paid.assert_not_awaited()
        self.assertEqual([e['payload']['text'] for e in resumed if e['type'] == 'message.delta'], [explanation])
        self.assertNotIn('message.reset', [e['type'] for e in resumed])
        self.assertEqual(resumed[-1]['type'], 'input.required')
        self.assertEqual(store.get_turn(turn['id'], 'u1')['status'], 'waiting_user')

    def test_keep_result_after_repair_rejection_does_not_trigger_resubmission(self):
        question = {'question': '是否返修？', 'options': ['返修这张图', '保留当前结果，不返修'],
                    'confirmation_type': 'repair', 'repair_image_ids': ['out']}
        async def rejected(ctx, args):
            ctx.state.update(images=1, generated_ids=['out'], execution_attempted=True,
                             execution_succeeded=True, outputs={'out': {'label': '商品图'}})
            ctx.state['submission_confirmation'] = question
            return {'error': '用户尚未确认返修', 'submitted': False, 'code': 'submission_needs_confirmation',
                    'clarification': question}
        self.tools['generate_image'] = Tool('generate_image', '', {}, rejected)
        events = self._run(FakeModel([[('call', 'generate_image', {})]]), '生成1张商品图')
        row = store.get_turn(events[0]['turn_id'], 'u1')
        with patch.object(service, 'model_factory', lambda: FakeModel([[('text', '已保留当前结果，未返修。')]])):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, row,
                                                                       '保留当前结果，不返修'))))
        self.assertEqual(resumed[-1]['type'], 'turn.finished')
        self.assertIn('未返修', resumed[-1]['payload']['text'])
