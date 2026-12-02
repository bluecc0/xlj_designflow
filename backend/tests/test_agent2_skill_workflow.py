import asyncio
import json
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from backend.agent2 import skill_policy
from backend.agent2.engine import ModelStep, Tool, run_loop, _needs_execution, _no_new_image_work
from backend.agent2.skill_workflow import active_context, check_workflow_submission
from backend.agent2.submission_preflight import check_submission
from backend.tests import test_agent2_engine as fixtures
from backend.tests.test_agent2_engine import FakeModel, _events, _collect
from backend.agent2 import service, store, tools as image_tools


DIAGNOSIS = '不是，怎么回事啊，不是需要依次生成各个图片吗？为什么不按skill 执行，是skill 有更新还是没有调用到，找原因'
EXPLANATION = '当前总览虽已生成，但不能算按技能要求完成。我把每一格单独生成错误地压成了一次拼版。'


def event(kind, payload, turn='t1'):
    return {'turn_id': turn, 'type': kind, 'payload': payload}


def workflow_events():
    return [event('turn.started', {'text': '帮我生成一套模卡', 'skill': 'model-card-set'}),
        event('tool.started', {'call_id': 'load', 'tool': 'load_skill', 'args': {'name': 'model-card-set'}}),
        event('tool.finished', {'call_id': 'load', 'tool': 'load_skill', 'ok': True,
            'result': {'content': '每格单独生成，先正面定像；其余视角引用定像ID和原图。最后拼版。'}}),
        event('tool.started', {'call_id': 'ref', 'tool': 'read_skill_file',
            'args': {'name': 'model-card-set', 'path': 'references/prompts.md'}}),
        event('tool.finished', {'call_id': 'ref', 'tool': 'read_skill_file', 'ok': True,
            'result': {'content': 'A1正面；A2主视觉；A3左侧；A4右侧；A5侧面；A6全身；A7全身侧面。'}})]


class SkillWorkflowTests(unittest.IsolatedAsyncioTestCase):
    def test_diagnosis_is_not_new_generation(self):
        for text in [DIAGNOSIS, '这个skill不是应该先生成定像照吗，怎么回事直接生成了',
                     '为什么没有生成图片，查一下原因', '帮我分析这个生图任务失败的原因']:
            with self.subTest(text=text):
                self.assertTrue(_no_new_image_work(text))
                self.assertFalse(_needs_execution(text))

    def test_diagnosis_with_explicit_new_work_still_executes(self):
        for text in ['为什么没出图？重新生成一张图', '查一下原因，然后帮我生成一张图',
                     '为什么失败？赶紧修复并重新生成图片', '继续生成吧']:
            with self.subTest(text=text):
                self.assertFalse(_no_new_image_work(text))

    def test_scope_follows_corrections_but_not_unrelated_requests(self):
        events = workflow_events()
        for i, text in enumerate([DIAGNOSIS, '重新开始', '继续生成吧'], 2):
            events.append(event('turn.started', {'text': text}, 't' + str(i)))
            self.assertIn('model-card-set', active_context(events, 't' + str(i))['skills'])
        events.append(event('turn.started', {'text': '生成一张红色海报'}, 'new'))
        self.assertEqual(active_context(events, 'new'), {})

    def test_failed_load_does_not_authorize_skill(self):
        events = workflow_events()[:2]
        events.append(event('tool.finished', {'call_id': 'load', 'tool': 'load_skill', 'ok': False,
                                             'result': {'error': 'denied'}}))
        self.assertEqual(active_context(events, 't1'), {})

    def test_actual_output_ids_and_references_are_reconstructed(self):
        events = workflow_events() + [
            event('tool.started', {'call_id': 'g', 'tool': 'generate_image', 'args': {
                'images': [{'prompt': '正面定像照', 'reference_image_ids': ['original']}]}}),
            event('tool.finished', {'call_id': 'g', 'tool': 'generate_image', 'ok': True,
                'result': {'images': [{'id': 'anchor', 'label': '定像', 'index': 0}]}})]
        context = active_context(events, 't1')
        self.assertEqual(context['outputs'][0]['id'], 'anchor')
        self.assertEqual(context['outputs'][0]['reference_image_ids'], ['original'])
        self.assertIn('references/prompts.md', context['skills']['model-card-set']['files'])
        continued = active_context(events + [event('turn.started', {'text': '继续生成吧'}, 't2')], 't2')
        self.assertEqual(continued['continued_output_ids'], ['anchor'])
        restarted = active_context(events + [event('turn.started', {'text': '重新开始'}, 't2')], 't2')
        self.assertEqual(restarted['outputs'], [])
        self.assertEqual(restarted['continued_output_ids'], [])
        self.assertIn('model-card-set', restarted['skills'])

    def test_read_only_inspection_does_not_authorize_other_skills_or_scripts(self):
        context = active_context(workflow_events(), 't1')
        state = {'request': DIAGNOSIS, 'skill_context': context}
        with patch.object(skill_policy.memory, 'list_memories', return_value=[{'content': '不要默认使用技能'}]):
            for tool in ['load_skill', 'read_skill_file']:
                self.assertIsNone(skill_policy.rejection('u', state, 'model-card-set', tool=tool))
                self.assertIsNotNone(skill_policy.rejection('u', state, 'other', tool=tool))
            for tool in ['run_skill_script', 'use_skill_image']:
                self.assertIsNotNone(skill_policy.rejection('u', state, 'model-card-set', tool=tool))
            state['request'] = '不要用skill，继续生成'
            self.assertIsNotNone(skill_policy.rejection('u', state, 'model-card-set', tool='load_skill'))
            state['request'] = '不要读取skill，解释一下原因'
            self.assertIsNotNone(skill_policy.rejection('u', state, 'model-card-set', tool='read_skill_file'))

    async def test_explanation_is_kept_and_diagnostic_generation_blocked(self):
        class Model:
            def __init__(self): self.calls = 0
            async def stream(self, messages, tools):
                self.calls += 1
                if self.calls == 1:
                    yield 'step', ModelStep(tool_calls=[{'id': 'g', 'name': 'generate_image', 'arguments': '{}'}])
                else:
                    yield 'text', EXPLANATION
                    yield 'step', ModelStep(text=EXPLANATION)
        handler = AsyncMock(return_value={'images': []})
        events = []
        async def emit(kind, payload): events.append((kind, payload))
        result = await run_loop(model=Model(), tools={'generate_image': Tool('generate_image', '', {}, handler)},
            messages=[{'role': 'user', 'content': DIAGNOSIS}], emit=emit,
            ctx_base={'user': {'id': 'u'}, 'session_id': 's', 'turn_id': 't', 'state': {'request': DIAGNOSIS}})
        handler.assert_not_awaited()
        self.assertEqual(result.text, EXPLANATION)
        self.assertEqual([p['text'] for k, p in events if k == 'message.delta'], [EXPLANATION])
        self.assertNotIn('message.reset', [k for k, p in events])

    async def test_stream_failure_never_publishes_partial_answer(self):
        class Model:
            async def stream(self, messages, tools):
                yield 'text', '本来会消失的半段回答'
                raise RuntimeError('connection lost')
        emit = AsyncMock()
        with self.assertRaisesRegex(RuntimeError, 'connection lost'):
            await run_loop(model=Model(), tools={}, messages=[{'role': 'user', 'content': '你好'}],
                emit=emit, ctx_base={'state': {}})
        emit.assert_not_awaited()

    async def test_loaded_skill_without_action_refs_still_checked_before_payment(self):
        ctx = SimpleNamespace(user={'id': 'u'}, session_id='s', turn_id='t1', state={'request': '只做A版'})
        complete = AsyncMock(return_value=SimpleNamespace(json=lambda: {'choices': [{'message': {'content':
            json.dumps({'conflicts': [{'index': 0, 'reason': '每格单独生成，不能生成整页拼图'}]})}}]}))
        with patch('backend.agent2.submission_preflight.store.list_events', return_value=workflow_events()), \
             patch('backend.agent2.submission_preflight.store.get_artifact', return_value=None):
            result = await check_submission(ctx, [{'prompt': '一次生成7格总览', 'reference_image_ids': ['original']}], [],
                read_image=lambda *args: self.fail('text workflow check does not need image download'),
                encode_image=lambda *args: '', complete=complete)
        self.assertTrue(result['submission_conflicts'])
        complete.assert_not_awaited()

    def test_stage_dependencies_and_consent_are_checked_without_a_model(self):
        content = ('每格单独生成。\n1. **A1 正面头像（5:6）**：先做它。后面所有格都以它和原图为参考。\n'
                   '2. **A2 主视觉半身（2:3）**：继续。\n## 拼版\npython scripts/assemble_card.py')
        workflow = {'skills': {'card': {'content': content}}, 'outputs': [], 'started_turn_id': 'new'}
        history = [{'turn_id': 'old', 'text': '同意只交付单图'}, {'turn_id': 'new', 'text': '制作模卡'}]
        anchor = {'label': 'A1 定像', 'prompt': '正面肖像', 'aspect_ratio': '4:5', 'reference_image_ids': ['original']}
        self.assertIn('clarification', check_workflow_submission(workflow, history, [anchor]))
        history.append({'turn_id': 'new', 'text': '同意只交付单图，允许改用4:5'})
        self.assertIsNone(check_workflow_submission(workflow, history, [anchor]))
        child = {'label': 'A2 主视觉半身', 'prompt': '半身像', 'reference_image_ids': ['original']}
        self.assertIn('submission_conflicts', check_workflow_submission(workflow, history, [child]))
        workflow['outputs'] = [{'id': 'anchor', 'label': 'A1 定像', 'reference_image_ids': ['original']}]
        self.assertIn('submission_conflicts', check_workflow_submission(workflow, history, [child]))
        child['reference_image_ids'].append('anchor')
        self.assertIsNone(check_workflow_submission(workflow, history, [child]))
        valid_anchor = {**anchor, 'prompt': 'Single portrait. No collage, no grid.'}
        self.assertIsNone(check_workflow_submission(workflow, history, [valid_anchor]))
        self.assertIsNone(check_workflow_submission(workflow, history,
            [{'label': 'B1 白底正面', 'prompt': '白底头像', 'reference_image_ids': ['original']}]))
        history.append({'turn_id': 'new', 'text': '不同意替代，保留原要求'})
        self.assertIn('clarification', check_workflow_submission(workflow, history, [child]))

    async def test_plain_generation_does_not_add_workflow_requests(self):
        ctx = SimpleNamespace(state={'request': '红色海报'})
        complete = AsyncMock()
        self.assertIsNone(await check_submission(ctx, [{'prompt': '红色海报'}], [],
            read_image=None, encode_image=None, complete=complete))
        complete.assert_not_awaited()


class CapabilityConsentTests(unittest.TestCase):
    setUp = fixtures.Agent2EngineTest.setUp
    tearDown = fixtures.Agent2EngineTest.tearDown
    _run = fixtures.Agent2EngineTest._run

    def test_unsupported_ratio_waits_for_explicit_consent_then_submits_once(self):
        self.tools['generate_image'] = Tool('generate_image', '', {}, image_tools.generate_image)
        paid = AsyncMock(return_value={'id': 'img_result', 'index': 0})
        with patch.object(image_tools, '_generate_one', paid), \
             patch.object(image_tools, 'check_reference_roles', AsyncMock(return_value=None)):
            events = self._run(FakeModel([[('call', 'generate_image', {
                'images': [{'prompt': '商品图'}], 'aspect_ratio': '4:5'})]]), '生成一张商品图，5:6')
            self.assertEqual(events[-1]['type'], 'input.required')
            paid.assert_not_awaited()
            pending_turn = store.get_turn(events[0]['turn_id'], 'u1')
            model = FakeModel([[('call', 'generate_image', {
                'images': [{'prompt': '商品图'}], 'aspect_ratio': '4:5'})], [('text', '已按你同意的4:5生成。')]])
            with patch.object(service, 'model_factory', lambda: model):
                resumed = _events(asyncio.run(_collect(service.resume_turn(self.user,
                    store.get_session(self.session['id'], 'u1'), pending_turn, '可以'))))
            self.assertEqual(resumed[-1]['type'], 'turn.finished')
            self.assertEqual(paid.await_count, 1)
            self.assertEqual(paid.call_args.kwargs['size'], '4:5')

    def test_declining_alternative_never_calls_model_or_paid_tool(self):
        self.tools['generate_image'] = Tool('generate_image', '', {}, image_tools.generate_image)
        events = self._run(FakeModel([[('call', 'generate_image', {
            'images': [{'prompt': '商品图'}], 'aspect_ratio': '5:6'})]]), '生成一张商品图，5:6')
        turn = store.get_turn(events[0]['turn_id'], 'u1')
        factory = AsyncMock()
        with patch.object(service, 'model_factory', factory):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user,
                store.get_session(self.session['id'], 'u1'), turn, '不允许替代，暂停'))))
        factory.assert_not_called()
        self.assertEqual(resumed[-1]['type'], 'turn.finished')
        self.assertIn('已暂停', resumed[-1]['payload']['text'])

    def test_question_about_alternative_is_not_consent(self):
        self.tools['generate_image'] = Tool('generate_image', '', {}, image_tools.generate_image)
        events = self._run(FakeModel([[('call', 'generate_image', {
            'images': [{'prompt': '商品图'}], 'aspect_ratio': '5:6'})]]), '生成一张商品图，5:6')
        turn = store.get_turn(events[0]['turn_id'], 'u1')
        factory = AsyncMock()
        with patch.object(service, 'model_factory', factory):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user,
                store.get_session(self.session['id'], 'u1'), turn, '为什么改用4:5？'))))
        factory.assert_not_called()
        self.assertEqual(resumed[-1]['type'], 'input.required')
        self.assertEqual(store.get_turn(turn['id'], 'u1')['status'], 'waiting_user')

    def test_another_call_cannot_bypass_pending_confirmation(self):
        ctx = SimpleNamespace(user=self.user, session_id=self.session['id'], turn_id='t', state={'request': '生成商品图'})
        paid = AsyncMock()
        async def submit():
            first = await image_tools.generate_image(ctx, {'images': [{'prompt': '商品图'}], 'aspect_ratio': '5:6'})
            second = await image_tools.generate_image(ctx, {'images': [{'prompt': '商品图'}], 'aspect_ratio': '4:5'})
            return first, second
        with patch.object(image_tools, '_generate_one', paid):
            first, second = asyncio.run(submit())
        paid.assert_not_awaited()
        self.assertEqual(first['clarification'], second['clarification'])

    def test_preflight_receives_effective_shared_refs_and_parameters(self):
        ctx = SimpleNamespace(user=self.user, session_id=self.session['id'], turn_id='t', state={'request': '生成商品图'})
        checked = AsyncMock(return_value=None)
        with patch.object(image_tools, '_generate_one', AsyncMock(return_value={'id': 'out', 'index': 0})), \
             patch.object(image_tools, '_artifact_bytes', return_value=(b'x', 'ref.png')), \
             patch.object(image_tools, 'check_reference_roles', AsyncMock(return_value=None)), \
             patch.object(image_tools, 'check_submission', checked):
            result = asyncio.run(image_tools.generate_image(ctx, {'images': [{'prompt': '商品图'}],
                'reference_image_ids': ['original'], 'aspect_ratio': '4:5'}))
        self.assertNotIn('error', result)
        actual = checked.call_args.args[1][0]
        self.assertEqual(actual['reference_image_ids'], ['original'])
        self.assertEqual(actual['aspect_ratio'], '4:5')
        self.assertEqual(actual['model'], 'gpt-image-2.6')

