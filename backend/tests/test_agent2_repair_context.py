import asyncio
import copy
import json
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from backend.agent2 import execution_state, repair_policy, service, store, tools
from backend.agent2.engine import Tool
from backend.tests import test_agent2_engine as engine_fixtures
from backend.tests import test_agent2_execution_regressions as fixtures
from backend.tests.test_agent2_engine import FakeModel, _collect, _events


class RepairContextTests(unittest.IsolatedAsyncioTestCase):
    setUp = fixtures.SubmissionRegressionTests.setUp
    def events(self, answer='只改第二张', question='这次要调整哪张？'):
        return [
            {'seq': 1, 'turn_id': 'previous', 'type': 'tool.finished', 'payload': {
                'tool': 'generate_image', 'ok': True,
                'result': {'images': [{'id': 'first', 'index': 0}, {'id': 'second', 'index': 1}]}}},
            {'seq': 2, 'turn_id': 't', 'type': 'turn.started', 'payload': {
                'text': '边框和之前一样不要动啊，一直都是正六边形边框，篮筐不用搞那么大那么高啊'}},
            {'seq': 3, 'turn_id': 't', 'type': 'input.required', 'payload': {
                'question': question, 'options': ['只改第一张', '只改第二张', '两张都改']}},
            {'seq': 4, 'turn_id': 't', 'type': 'input.answered', 'payload': {'answer': answer}},
        ]

    def outputs(self):
        original = {'prompt': '保留原边框', 'reference_image_ids': ['original'],
                    'user_requirements': [{'turn_id': 'previous', 'text': '去掉弧线，其他不变'}]}
        self.ctx.state.update(request='边框保持正六边形，篮筐缩小下移', current_request='只改第二张',
            outputs={rid: {'reference_image_ids': ['original'], 'submission_contract': copy.deepcopy(original)}
                     for rid in ['first', 'second']})

    async def submit(self, events, target='second', paid=None):
        paid = paid or AsyncMock(return_value={'id': 'fixed', 'index': 0})
        with patch.object(store, 'list_events', return_value=events), patch.object(tools, '_generate_one', paid):
            result = await tools.generate_image(self.ctx, {'model': 'nano-banana-pro', 'resolution': '1K',
                'images': [{'prompt': '边框保持正六边形，篮筐缩小下移', 'repair_of': target,
                            'reference_image_ids': [target, 'original']}]})
        return result, paid

    async def test_original_selection_is_authorization_without_second_confirmation(self):
        self.outputs()
        result, paid = await self.submit(self.events())
        self.assertNotIn('error', result)
        paid.assert_awaited_once()

    async def test_short_selection_answer_is_bound_to_the_pending_repair_question(self):
        self.outputs()
        result, paid = await self.submit(self.events(answer='第二张'))
        self.assertNotIn('error', result)
        paid.assert_awaited_once()

    async def test_second_image_selection_cannot_authorize_first_image(self):
        self.outputs()
        result, paid = await self.submit(self.events(), target='first')
        self.assertIn('clarification', result)
        paid.assert_not_awaited()

    async def test_inspection_selection_is_not_permission_to_repair(self):
        self.outputs()
        result, paid = await self.submit(self.events(answer='第二张', question='要检查哪张？'))
        self.assertIn('clarification', result)
        paid.assert_not_awaited()

    async def test_cancelled_selection_never_authorizes_payment(self):
        self.outputs()
        result, paid = await self.submit(self.events(answer='不要改第二张'))
        self.assertIn('clarification', result)
        paid.assert_not_awaited()

    async def test_selecting_first_image_cannot_accidentally_repair_second(self):
        self.outputs()
        result, paid = await self.submit(self.events(answer='只改第一张'), target='first')
        self.assertNotIn('error', result)
        paid.assert_awaited_once()

    async def test_selection_stays_bound_to_batch_at_question_time(self):
        self.outputs()
        events = self.events()
        events.insert(3, {'seq': 3.5, 'turn_id': 't', 'type': 'tool.finished', 'payload': {
            'tool': 'generate_image', 'ok': True, 'result': {'images': [{'id': 'unrelated', 'index': 0}]}}})
        result, paid = await self.submit(events)
        self.assertNotIn('error', result)
        paid.assert_awaited_once()

    def test_output_count_and_punctuation_are_not_an_image_selection(self):
        for text in ['返修这张图，整理头发。', '返修这张图，重新生成2张']:
            self.assertIsNone(repair_policy.selected_repairs(text, {'_repair_candidates': ['first', 'second']}))

    async def test_selection_is_consumed_once_and_survives_checkpoint(self):
        self.outputs()
        result, paid = await self.submit(self.events())
        self.assertNotIn('error', result)
        self.ctx.state = execution_state.restore(execution_state.snapshot(self.ctx.state))
        result, _ = await self.submit(self.events(), paid=paid)
        self.assertIn('clarification', result)
        paid.assert_awaited_once()

    async def test_repair_contract_appends_only_this_turns_user_amendments(self):
        self.outputs()
        original = copy.deepcopy(self.ctx.state['outputs']['second']['submission_contract'])
        events = self.events()
        events.insert(0, {'seq': 0, 'turn_id': 'unrelated', 'type': 'turn.started',
                          'payload': {'text': '另一张图使用红色背景'}})
        result, _ = await self.submit(events)
        self.assertNotIn('error', result)
        contract = self.ctx.state['outputs']['fixed']['submission_contract']
        content = json.dumps(contract['user_requirements'], ensure_ascii=False)
        self.assertIn('正六边形', content)
        self.assertIn('去掉弧线', content)
        self.assertNotIn('另一张图', content)
        self.assertEqual(self.ctx.state['outputs']['second']['submission_contract'], original)

    async def test_new_border_requirement_is_available_to_later_inspection(self):
        self.outputs()
        result, _ = await self.submit(self.events())
        self.assertNotIn('error', result)
        saved = execution_state.restore(execution_state.snapshot(self.ctx.state))
        contract = saved['outputs']['fixed']['submission_contract']
        artifact = {'source_tool_call_id': 'paid', 'meta': {
            'reference_image_ids': ['second', 'original'], 'submission_contract': contract}}
        response = SimpleNamespace(json=lambda: {'choices': [{'message': {'content': json.dumps({
            'status': 'fail', 'analysis': '两条斜边明显不等长，不符合正六边形要求',
            'issues': [{'requirement': '正六边形边框', 'evidence': '两条斜边明显不等长'}]}, ensure_ascii=False)}}]})
        with patch.object(store, 'get_artifact', return_value=artifact), \
             patch.object(tools, 'compress_image_to_data_url', return_value='data:image/png;base64,test'), \
             patch.object(tools, 'routed_chat_completion', AsyncMock(return_value=response)):
            self.ctx.state = {'request': '你自己看看边框是不是正六边形'}
            inspection = await tools.analyze_image(self.ctx, {'image_id': 'fixed', 'reference_image_ids': ['original']})
        self.assertEqual(inspection['status'], 'fail')
        self.assertIn('不等长', inspection['analysis'])
        self.assertEqual(len(inspection['issues']), 1)

    async def test_legacy_repair_inspection_recovers_only_pre_submission_user_amendments(self):
        self.outputs()
        contract = copy.deepcopy(self.ctx.state['outputs']['second']['submission_contract'])
        artifact = {'session_id': 's', 'source_tool_call_id': 'old_repair', 'meta': {
            'repair_of': 'second', 'reference_image_ids': ['original'], 'submission_contract': contract}}
        events = self.events()
        events.extend([
            {'turn_id': 't', 'type': 'tool.started', 'payload': {'tool': 'generate_image', 'call_id': 'old_repair'}},
            {'turn_id': 'later', 'type': 'turn.started', 'payload': {'text': '下一张改成圆形'}},
        ])
        response = SimpleNamespace(json=lambda: {'choices': [{'message': {'content': json.dumps({
            'status': 'fail', 'analysis': '边框不符合正六边形要求', 'issues': [
                {'requirement': '正六边形边框', 'evidence': '左右边长不一致'}]}, ensure_ascii=False)}}]})
        with patch.object(store, 'get_artifact', return_value=artifact), \
             patch.object(store, 'list_events', return_value=events), \
             patch.object(tools, 'compress_image_to_data_url', return_value='data:image/png;base64,test'), \
             patch.object(tools, 'routed_chat_completion', AsyncMock(return_value=response)) as model:
            self.ctx.state = {'request': '检查旧结果'}
            result = await tools.analyze_image(self.ctx, {'image_id': 'legacy'})
        self.assertEqual(result['status'], 'fail')
        sent = model.call_args.args[1]['messages'][0]['content'][0]['text']
        self.assertIn('正六边形边框', sent)
        self.assertNotIn('下一张改成圆形', sent)
        self.assertNotIn('正六边形', json.dumps(contract, ensure_ascii=False))


class RepairConversationTests(unittest.TestCase):
    setUp = engine_fixtures.Agent2EngineTest.setUp
    tearDown = engine_fixtures.Agent2EngineTest.tearDown
    _run = engine_fixtures.Agent2EngineTest._run

    def test_select_repair_then_inspect_new_requirement_across_real_checkpoints(self):
        contract = {'prompt': '保留原有边框和标识', 'user_requirements': [
            {'turn_id': 'previous', 'text': '去掉弧线，其他保持完全不变'}]}
        originals = [store.create_artifact(session_id=self.session['id'], user_id='u1', kind='image',
            url='/test-only.png', position=i, source_tool_call_id='initial',
            meta={'reference_image_ids': ['original'], 'submission_contract': copy.deepcopy(contract)}) for i in range(2)]
        store.append_event(self.session['id'], 'previous', 'tool.finished', {'tool': 'generate_image',
            'ok': True, 'result': {'images': [{'id': a['id'], 'index': i} for i, a in enumerate(originals)]}})
        self.tools['generate_image'] = Tool('generate_image', '', {}, tools.generate_image)
        self.tools['analyze_image'] = Tool('analyze_image', '', {}, tools.analyze_image)
        paid_calls = []

        async def paid(ctx, index, item, **kwargs):
            paid_calls.append(item)
            artifact = store.create_artifact(session_id=ctx.session_id, user_id='u1', kind='image',
                url='/test-only.png', source_tool_call_id=ctx.call_id, meta={
                    'reference_image_ids': item['reference_image_ids'],
                    'submission_contract': copy.deepcopy(item['_submission_contract'])})
            return {'id': artifact['id'], 'url': artifact['url'], 'index': index}

        with patch.object(tools, '_generate_one', paid), \
             patch.object(tools, '_artifact_bytes', return_value=(b'test-only', 'test.png')), \
             patch.object(tools, 'compress_image_to_data_url', return_value='data:image/png;base64,test'), \
             patch.object(tools, 'check_reference_roles', AsyncMock(return_value=None)), \
             patch.object(tools, 'check_submission', AsyncMock(return_value=None)):
            events = self._run(FakeModel([[('call', 'ask_user', {
                'question': '这次要调整哪张？', 'options': ['只改第一张', '只改第二张', '两张都改']})]]),
                '边框和之前一样不要动啊，一直都是正六边形边框，篮筐不用搞那么大那么高啊')
            turn = store.get_turn(events[0]['turn_id'], 'u1')
            model = FakeModel([[('call', 'generate_image', {'model': 'nano-banana-pro', 'resolution': '1K',
                'aspect_ratio': '1:1', 'images': [{'prompt': '保留正六边形，缩小篮筐',
                    'repair_of': originals[1]['id'], 'reference_image_ids': [originals[1]['id'], 'original']}]})],
                [('text', '第二张已按要求生成，请查看。')]])
            with patch.object(service, 'model_factory', lambda: model):
                resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, turn, '只改第二张'))))
            self.assertEqual(resumed[-1]['type'], 'turn.finished')
            self.assertNotIn('input.required', [e['type'] for e in resumed])
            self.assertEqual(len(paid_calls), 1)
            self.assertEqual(paid_calls[0]['repair_of'], originals[1]['id'])
            finished = next(e for e in resumed if e['type'] == 'tool.finished' and e['payload']['tool'] == 'generate_image')
            repaired_id = finished['payload']['result']['images'][0]['id']
            response = SimpleNamespace(json=lambda: {'choices': [{'message': {'content': json.dumps({
                'status': 'fail', 'analysis': '边框两侧边长不等，未保留正六边形', 'issues': [
                    {'requirement': '正六边形边框', 'evidence': '边框两侧边长不等'}]}, ensure_ascii=False)}}]})
            with patch.object(tools, 'routed_chat_completion', AsyncMock(return_value=response)):
                inspected = self._run(FakeModel([[('call', 'analyze_image', {'image_id': repaired_id,
                    'reference_image_ids': [originals[1]['id']]})],
                    [('text', '检查发现两侧边长不等，边框未符合正六边形要求，未自动返修。')]]),
                    '你自己看看边框是不是正六边形')
            receipt = next(e for e in inspected if e['type'] == 'tool.finished')['payload']['result']
            self.assertEqual(receipt['status'], 'fail')
            self.assertIn('边长不等', receipt['analysis'])
            self.assertEqual(inspected[-1]['type'], 'turn.finished')
            self.assertEqual(len(paid_calls), 1)
        original_meta = json.loads(store.get_artifact(originals[1]['id'], 'u1')['meta_json'])
        self.assertEqual(original_meta['submission_contract'], contract)
