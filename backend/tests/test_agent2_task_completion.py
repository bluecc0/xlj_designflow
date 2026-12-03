import asyncio
import json
import unittest
from unittest.mock import AsyncMock, patch

from backend.agent2 import engine, execution_state, service, store
from backend.agent2.engine import Tool
from backend.tests import test_agent2_engine as fixtures
from backend.tests.test_agent2_engine import FakeModel, _collect, _events


class TaskCompletionTests(unittest.TestCase):
    setUp = fixtures.Agent2EngineTest.setUp
    tearDown = fixtures.Agent2EngineTest.tearDown
    _run = fixtures.Agent2EngineTest._run

    def test_price_audit_report_finishes_once_without_image_execution(self):
        result = {'checked': 196, 'counts': {'一致': 174, '不一致': 13, '文案待确认': 9},
                  'images': [{'id': 'img_card', 'url': '/card.png'}]}
        audit = AsyncMock(return_value=result)
        self.tools['check_prices'] = Tool('check_prices', '', {}, audit)
        text = '已完成价格核对，以下是本次处理结果：196个商品，174个一致。'
        model = FakeModel([[('call', 'check_prices', {'folder': 'fixture', 'table': 'fixture'})], [('text', text)]])
        events = self._run(model, '核对文件夹图片上的价格，以表格为准')
        self.assertEqual(events[-1]['type'], 'turn.finished')
        self.assertEqual(events[-1]['payload']['text'], text)
        self.assertNotIn('message.reset', [e['type'] for e in events])
        self.assertEqual(len(model.seen), 2)
        self.assertEqual(self.calls, [])
        audit.assert_awaited_once()

    def test_future_non_image_tools_work_without_registering_as_image_executors(self):
        for name, request, summary in [
            ('read_table', '读取表格并整理内容', '已完成表格处理，以下是整理结果。'),
            ('search_documents_v2', '检索文档并汇总', '已完成检索，以下是整理结果。'),
            ('compare_stock', '核对库存', '已完成库存核对，下面是本次处理结果。'),
        ]:
            with self.subTest(tool=name):
                tool = AsyncMock(return_value={'rows': [{'value': 1}]})
                self.tools[name] = Tool(name, '', {}, tool)
                events = self._run(FakeModel([[('call', name, {})], [('text', summary)]]), request)
                self.assertEqual(events[-1]['type'], 'turn.finished')
                self.assertNotIn('message.reset', [e['type'] for e in events])
                tool.assert_awaited_once()

    def test_price_report_can_describe_its_real_annotated_images(self):
        self.tools['check_prices'] = Tool('check_prices', '', {}, AsyncMock(return_value={
            'checked': 1, 'images': [{'id': 'img_card'}]}))
        events = self._run(FakeModel([[('call', 'check_prices', {})],
            [('text', '已生成标注图片，价格核对结果在卡片上。')]]), '核对价格')
        self.assertEqual(events[-1]['type'], 'turn.finished')
        self.assertNotIn('message.reset', [e['type'] for e in events])

    def test_reading_table_cannot_replace_requested_image_generation(self):
        self.tools['read_table'] = Tool('read_table', '', {}, AsyncMock(return_value={'rows': []}))
        events = self._run(FakeModel([[('call', 'read_table', {})], [('text', '已生成图片。')],
            [('call', 'generate_image', {'images': [{'prompt': 'product'}]})], [('text', '已生成图片。')]]),
            '根据表格生成一张商品图片')
        self.assertEqual(events[-1]['type'], 'turn.finished')
        self.assertIn('message.reset', [e['type'] for e in events])
        self.assertEqual(len(self.calls), 1)

    def test_successful_audit_does_not_authorize_invented_image_or_paid_retry(self):
        audit = AsyncMock(return_value={'checked': 1})
        self.tools['check_prices'] = Tool('check_prices', '', {}, audit)
        events = self._run(FakeModel([[('call', 'check_prices', {})],
            [('text', '已生成一张促销海报图片。')], [('text', '已完成价格核对，结果为一致。')]]), '核对价格')
        self.assertEqual(events[-1]['type'], 'turn.finished')
        self.assertEqual(self.calls, [])
        audit.assert_awaited_once()
        self.assertEqual([e['payload']['text'] for e in events if e['type'] == 'message.delta'],
                         ['已完成价格核对，结果为一致。'])

    def test_summary_correction_cannot_repeat_audit_or_start_image_work(self):
        for tool in ['check_prices', 'generate_image']:
            with self.subTest(tool=tool):
                audit = AsyncMock(return_value={'checked': 1})
                self.tools['check_prices'] = Tool('check_prices', '', {}, audit)
                events = self._run(FakeModel([[('call', 'check_prices', {})],
                    [('text', '已生成促销海报图片。')], [('call', tool, {})]]), '核对价格')
                self.assertEqual(events[-1]['type'], 'turn.failed')
                self.assertIn('结果已保留', events[-1]['payload']['message'])
                audit.assert_awaited_once()
                self.assertEqual(self.calls, [])

    def test_failed_non_image_tool_is_not_silently_retried(self):
        audit = AsyncMock(return_value={'error': 'folder unavailable'})
        self.tools['check_prices'] = Tool('check_prices', '', {}, audit)
        events = self._run(FakeModel([[('call', 'check_prices', {})],
            [('text', '已完成价格核对，以下是处理结果。')], [('text', '文件夹读取失败，本次未完成核对。')]]),
            '核对价格')
        self.assertEqual(events[-1]['type'], 'turn.finished')
        self.assertIn('未完成', events[-1]['payload']['text'])
        audit.assert_awaited_once()

    def test_receipts_survive_waiting_and_process_restart(self):
        self.tools['check_prices'] = Tool('check_prices', '', {}, AsyncMock(return_value={'checked': 1}))
        events = self._run(FakeModel([[('call', 'check_prices', {})],
            [('call', 'ask_user', {'question': '需要按分组汇总吗？', 'options': ['需要', '不用']})]]), '核对价格')
        row = store.get_turn(events[0]['turn_id'], 'u1')
        saved = json.loads(row['engine_state'])
        self.assertTrue(saved['execution']['tool_outcomes']['check_prices']['succeeded'])
        # Simulate a checkpoint written before the generic receipt field existed.
        saved['execution'].pop('tool_outcomes')
        store.update_turn(row['id'], status='waiting_user', engine_state=saved)
        row = store.get_turn(row['id'], 'u1')
        with patch.object(service, 'model_factory', lambda: FakeModel([
            [('text', '已完成核对，以下是本次处理结果，按分组列出。')]])):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, row, '需要'))))
        self.assertEqual(resumed[-1]['type'], 'turn.finished')
        self.assertNotIn('message.reset', [e['type'] for e in resumed])

    def test_old_session_receipts_do_not_complete_a_new_task(self):
        self.tools['check_prices'] = Tool('check_prices', '', {}, AsyncMock(return_value={'checked': 1}))
        self._run(FakeModel([[('call', 'check_prices', {})], [('text', '已完成核对。')]]), '核对价格')
        events = self._run(FakeModel([[('text', '已完成价格核对，以下是处理结果。')],
                                     [('text', '抱歉，本轮尚未执行新的核对。')]]), '核对另一个文件夹的价格')
        self.assertIn('message.reset', [e['type'] for e in events])
        self.assertIn('尚未执行', events[-1]['payload']['text'])


class ReceiptTests(unittest.TestCase):
    def test_restore_is_turn_scoped_and_preserves_result_facts(self):
        events = [
            {'turn_id': 'old', 'type': 'tool.finished', 'payload': {'tool': 'old', 'ok': True}},
            {'turn_id': 't', 'type': 'tool.finished', 'payload': {'tool': 'new_tool', 'ok': True,
                                                             'result': {'images': [{'id': 'card'}]}}},
            {'turn_id': 't', 'type': 'tool.finished', 'payload': {'tool': 'failed', 'ok': False}},
        ]
        state = {}
        engine.restore_tool_outcomes(state, events, 't')
        restored = execution_state.restore(execution_state.snapshot(state))
        self.assertNotIn('old', restored['tool_outcomes'])
        self.assertTrue(restored['tool_outcomes']['new_tool']['images'])
        self.assertFalse(restored['tool_outcomes']['failed']['succeeded'])
