import asyncio
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from backend import job_store
from backend.agent2 import service, store, tools, skill_plan
from backend.agent2.engine import Tool
from backend.tests.test_agent2_engine import FakeModel, _collect, _events


CONTENT = '每格单独生成。\n1. **A1 正面头像（3:4）**：先做它。后面所有格都以它和原图为参考。\n2. **A2 主视觉（2:3）**：后续。'


class SkillPlanTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.patches = []
        def mock(obj, name, value):
            p = patch.object(obj, name, value)
            self.patches.append(p)
            return p.start()
        self.addCleanup(lambda: [p.stop() for p in reversed(self.patches)])
        mock(job_store, '_DB_PATH', Path(self.tmp.name) / 'plan.db')
        store.init_tables()
        self.user = {'id': 'plan_user', 'username': 'tester'}
        self.session = store.create_session(self.user['id'])
        self.path = Path(self.tmp.name) / 'original.png'
        self.path.write_bytes(b'fixture')
        self.original = store.create_artifact(session_id=self.session['id'], user_id=self.user['id'], kind='upload',
            url='/original.png', path=str(self.path), label='原始人物')
        mock(service, '_user_skill_dir', lambda user: None)
        mock(service, '_build_turn_system_prompt', lambda *args, **kwargs: 'test')
        mock(tools, '_load_skill', lambda ctx, name: SimpleNamespace(name=name, content=CONTENT))
        mock(tools, 'check_reference_roles', AsyncMock(return_value=None))
        mock(tools.memory, 'list_memories', lambda uid: [])
        self.paid, self.checked = [], []
        self.check_status = 'pass'
        async def generate(ctx, index, item, **kwargs):
            self.paid.append({'item': dict(item), **kwargs})
            a = store.create_artifact(session_id=ctx.session_id, user_id=ctx.user['id'], kind='image',
                url='/generated.png', path=str(self.path), label=item.get('label') or '', source_tool_call_id=ctx.call_id,
                meta={'reference_image_ids': item.get('reference_image_ids') or kwargs.get('shared_ids') or []})
            return {'id': a['id'], 'index': index, 'label': a['label'], 'url': a['url']}
        mock(tools, '_generate_one', generate)
        async def analyze(ctx, args):
            self.checked.append(args)
            return {'status': self.check_status, 'analysis': '参考对照核查', 'issues': []}
        registry = {
            'plan_skill': Tool('plan_skill', '', {}, skill_plan.declare),
            'generate_image': Tool('generate_image', '', {}, tools.generate_image),
            'analyze_image': Tool('analyze_image', '', {}, analyze),
            'ask_user': Tool('ask_user', '', {}, AsyncMock(), suspends=True),
        }
        mock(service, 'tools_factory', lambda: registry)
        self.args = {'name': 'model-card-set', 'scope': 'A版两张测试单图', 'appearance': '保留原图圆领上衣，不使用吊带模板',
            'needs_confirmation': True,
            'delivery_note': '按约定未拼版。',
            'reference_image_ids': [self.original['id']], 'steps': [
                {'id': 'A1', 'label': 'A1 正面定像', 'aspect_ratio': '3:4', 'depends_on': [], 'confirm': True, 'inspect': True},
                {'id': 'A2', 'label': 'A2 主视觉', 'aspect_ratio': '2:3', 'depends_on': ['A1'], 'confirm': False, 'inspect': True}]}

    def start(self, model, text='帮我生成一套模卡'):
        with patch.object(service, 'model_factory', lambda: model):
            return _events(asyncio.run(_collect(service.start_turn(self.user,
                store.get_session(self.session['id'], self.user['id']), text, [], skill=self.args['name']))))

    def resume(self, answer, model=None):
        active = store.get_active_turn(self.session['id'])
        turn = store.get_turn(active['id'], self.user['id'])
        model = model or FakeModel([])
        with patch.object(service, 'model_factory', lambda: model):
            return _events(asyncio.run(_collect(service.resume_turn(self.user,
                store.get_session(self.session['id'], self.user['id']), turn, answer))))

    def declare(self):
        events = self.start(FakeModel([[('call', 'plan_skill', self.args)]]))
        self.assertEqual(events[-1]['type'], 'input.required')
        self.assertEqual(events[-1]['payload']['workflow_action'], 'approve_plan')
        return events

    def image_args(self, sid, extra_refs=()):
        step = next(s for s in self.args['steps'] if s['id'] == sid)
        return {'aspect_ratio': step['aspect_ratio'], 'images': [{'plan_step_id': sid,
            'label': step['label'], 'prompt': '保持同一人物，保留圆领上衣，单张棚拍',
            'reference_image_ids': [self.original['id'], *extra_refs]}]}

    def test_whole_plan_approval_has_scope_count_appearance_and_no_payment(self):
        events = self.declare()
        question = events[-1]['payload']['question']
        for text in ['共2张', '圆领上衣', '不会自动增加付费返修', '3:4', '2:3']:
            self.assertIn(text, question)
        self.assertEqual(self.paid, [])
        self.assertEqual(self.checked, [])

    def test_full_execution_persists_confirmation_and_checks_before_finish(self):
        self.declare()
        events = self.resume('按计划执行', FakeModel([[('call', 'generate_image', self.image_args('A1'))],
                                                   [('text', '整套都完成了')]]))
        self.assertEqual(events[-1]['type'], 'input.required')
        self.assertEqual(events[-1]['payload']['workflow_action'], 'confirm_step')
        self.assertEqual(len(self.paid), 1)
        self.assertEqual(len(self.checked), 1)
        self.assertNotIn('整套都完成了', json.dumps(events, ensure_ascii=False))
        plan = skill_plan.project(store.list_events(self.session['id']))
        self.assertFalse(plan['complete'])
        anchor = plan['outputs']['A1']['id']
        self.assertEqual(self.checked[0]['reference_image_ids'], [self.original['id']])
        self.assertEqual(store.get_active_turn(self.session['id'])['status'], 'waiting_user')
        # No live runner or in-memory model is needed to resume after reload.
        self.assertEqual(service._running, {})
        events = self.resume('确认继续', FakeModel([[('call', 'generate_image', self.image_args('A2', [anchor]))],
                                                  [('text', '全部验收完美无误')]]))
        self.assertEqual(events[-1]['type'], 'turn.finished')
        self.assertEqual(len(self.paid), 2)
        self.assertEqual(len(self.checked), 2)
        self.assertTrue(skill_plan.project(store.list_events(self.session['id']))['complete'])
        self.assertIn('未拼版', events[-1]['payload']['text'])
        self.assertNotIn('完美无误', events[-1]['payload']['text'])

    def test_no_early_dependent_images_or_duplicate_paid_outputs(self):
        self.declare()
        bad = self.image_args('A2')
        model = FakeModel([[('call', 'generate_image', bad), ('call', 'generate_image', self.image_args('A1'))]])
        events = self.resume('按计划执行', model)
        self.assertEqual(events[-1]['type'], 'input.required')
        self.assertEqual(len(self.paid), 1)
        self.assertEqual(self.paid[0]['item']['plan_step_id'], 'A1')

    def test_failed_or_uncertain_check_does_not_automatically_redraw(self):
        self.declare()
        self.check_status = 'uncertain'
        events = self.resume('按计划执行', FakeModel([[('call', 'generate_image', self.image_args('A1'))]]))
        self.assertIn('接受当前结果继续', events[-1]['payload']['options'])
        self.assertEqual(len(self.paid), 1)
        events = self.resume('不接受，暂停')
        self.assertEqual(events[-1]['type'], 'turn.finished')
        self.assertTrue(skill_plan.project(store.list_events(self.session['id']))['paused'])
        self.assertEqual(len(self.paid), 1)

    def test_scope_edit_is_explicit_and_creates_no_images(self):
        self.declare()
        events = self.resume('修改范围或服装')
        self.assertEqual(events[-1]['type'], 'input.required')
        self.assertEqual(events[-1]['payload']['workflow_action'], 'revise_plan')
        self.assertEqual(self.paid, [])

    def test_plan_cannot_reference_other_users_artifacts(self):
        foreign = store.create_artifact(session_id=self.session['id'], user_id='other', kind='upload', url='/x')
        self.args['reference_image_ids'] = [foreign['id']]
        events = self.start(FakeModel([[('call', 'plan_skill', self.args)], [('text', '无法使用这张图')]]))
        self.assertFalse(any(e['type'] == 'workflow.planned' for e in events))
        self.assertEqual(self.paid, [])

    def test_declaring_new_plan_cannot_erase_submitted_unknown_work(self):
        self.declare()
        plan = skill_plan.project(store.list_events(self.session['id']))
        store.append_event(self.session['id'], 't', 'workflow.reserved',
            {'workflow_id': plan['id'], 'call_id': 'unknown_post', 'step_ids': ['A1']})
        ctx = SimpleNamespace(user=self.user, session_id=self.session['id'], turn_id='t', state={'workflow_id': plan['id']}, emit=AsyncMock())
        result = asyncio.run(skill_plan.declare(ctx, self.args))
        self.assertIn('尚无结果', result['error'])
        ctx.emit.assert_not_awaited()

    def test_cycles_and_duplicate_steps_are_rejected(self):
        self.args['steps'][0]['depends_on'] = ['A2']
        with self.assertRaises(ValueError):
            skill_plan.validate(self.args)

    def test_unrelated_skill_names_and_steps_work_without_extra_confirmation_or_checks(self):
        self.args.update(name='arbitrary-photo-workflow', scope='用户已明确的两张图片',
                         constraints='保留用户提供的主体', needs_confirmation=False)
        self.args.pop('appearance')
        self.args['steps'] = [
            {'id': 'seed_photo', 'label': '第一阶段', 'aspect_ratio': '3:4', 'depends_on': [], 'confirm': False, 'inspect': False},
            {'id': 'alternate_view', 'label': '第二阶段', 'aspect_ratio': '2:3', 'depends_on': ['seed_photo'], 'confirm': False, 'inspect': False}]
        class Model:
            def __init__(inner): inner.i = 0
            async def stream(inner, messages, specs):
                from backend.agent2.engine import ModelStep
                inner.i += 1
                if inner.i == 1:
                    name, args = 'plan_skill', self.args
                elif inner.i == 2:
                    name, args = 'generate_image', self.image_args('seed_photo')
                elif inner.i == 3:
                    plan = skill_plan.project(store.list_events(self.session['id']))
                    name, args = 'generate_image', self.image_args('alternate_view', [plan['outputs']['seed_photo']['id']])
                else:
                    yield 'step', ModelStep(text='完成')
                    return
                yield 'step', ModelStep(tool_calls=[{'id': 'c'+str(inner.i), 'name': name, 'arguments': json.dumps(args,ensure_ascii=False)}])
        events = self.start(Model(), '生成这两张图片')
        self.assertEqual(events[-1]['type'], 'turn.finished')
        self.assertNotIn('input.required', [e['type'] for e in events])
        self.assertEqual(len(self.paid), 2)
        self.assertEqual(self.checked, [])

    def test_undeclared_confirmation_is_not_added_after_successful_check(self):
        self.declare()
        events = self.resume('按计划执行', FakeModel([[('call', 'generate_image', self.image_args('A1'))]]))
        plan = skill_plan.project(store.list_events(self.session['id'])); anchor = plan['outputs']['A1']['id']
        events = self.resume('确认继续', FakeModel([
            [('call', 'ask_user', {'question': '再确认一下是否生成下一张', 'options': ['确认', '暂停']})],
            [('call', 'generate_image', self.image_args('A2', [anchor]))], [('text', '完成')]]))
        self.assertEqual(events[-1]['type'], 'turn.finished')
        self.assertNotIn('input.required', [e['type'] for e in events])
        self.assertEqual(len(self.paid), 2)

    def test_existing_authorized_repair_executor_is_not_overridden(self):
        ctx = SimpleNamespace(user=self.user, session_id=self.session['id'], turn_id='t',
                              state={'skill_repair_limit': 2}, emit=AsyncMock())
        result = asyncio.run(skill_plan.declare(ctx, self.args))
        self.assertEqual(result['recording'], 'existing_authorized_executor')
        self.assertNotIn('workflow_id', ctx.state)
        ctx.emit.assert_not_awaited()

    def test_missing_check_flags_do_not_default_to_extra_work(self):
        self.args['steps'][0].pop('inspect')
        with self.assertRaisesRegex(ValueError, '不得默认新增'):
            skill_plan.validate(self.args)
