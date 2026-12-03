"""Anonymized regressions for authorization, continuation and per-output receipts."""
import asyncio
import io
import json
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from PIL import Image

from backend.agent2 import engine, execution_state, service, skill_policy, store, tools
from backend.tests import test_agent2_engine as fixtures
from backend.tests.test_agent2_engine import FakeModel, _collect, _events


class ExecutionStateTests(unittest.TestCase):
    def test_old_preflight_only_checkpoint_is_reconciled_conservatively(self):
        state = {"execution_attempted": True, "execution_failed": True}
        events = [
            {"turn_id": "t", "type": "tool.started", "payload": {"tool": "generate_image", "call_id": "c"}},
            {"turn_id": "t", "type": "tool.finished", "payload": {"tool": "generate_image", "call_id": "c",
                "result": {"error": "确认用途", "clarification": {"question": "用途？"}}}},
        ]
        engine.reconcile_submission_state(state, events, "t")
        self.assertFalse(state["execution_attempted"])
        self.assertFalse(state["execution_failed"])
        self.assertTrue(state["submission_blocked"])
        for result in [{"error": "provider timeout"}, {"images": [{"id": "out"}]},
                       {"failed": [{"error": "provider failed"}]},
                       {"clarification": {"question": "?"}, "images": [{"id": "out"}]}]:
            with self.subTest(result=result):
                guarded = {"execution_attempted": True, "execution_failed": True}
                changed = [events[0], {**events[1], "payload": {**events[1]["payload"], "result": result}}]
                engine.reconcile_submission_state(guarded, changed, "t")
                self.assertTrue(guarded["execution_attempted"])
        pending = {"execution_attempted": True}
        engine.reconcile_submission_state(pending, events[:1], "t")
        self.assertTrue(pending["execution_attempted"])

    def test_roundtrip_drops_binary_caches_but_preserves_counts(self):
        state = {"images": 4, "skill_repair_limit": 2, "skill_refs": ["pose"],
                 "skill_reference_generations": {("scene", "pose"): 2},
                 "isolated_action_refs": {"pose": b"binary"}, "request": "not persisted"}
        restored = execution_state.restore(json.loads(json.dumps(execution_state.snapshot(state))))
        self.assertEqual(restored["skill_reference_generations"], {("scene", "pose"): 2})
        self.assertEqual(restored["images"], 4)
        self.assertEqual(restored["skill_repair_limit"], 2)
        self.assertNotIn("isolated_action_refs", restored)

    def test_multiline_at_is_authorization_not_a_memory_change(self):
        with patch.object(skill_policy.memory, "list_memories", return_value=[{"content": "不要默认使用skill"}]):
            self.assertTrue(skill_policy.skill_allowed("u", "@kids-lookbook\n生成4张", "kids-lookbook"))
            self.assertFalse(skill_policy.skill_allowed("u", "@kids-lookbook\n生成4张", "other"))
            self.assertFalse(skill_policy.skill_allowed("u", "@kids-lookbook\n不要使用技能", "kids-lookbook"))
            self.assertFalse(skill_policy.skill_allowed("u", "@kids-lookbook-extra", "kids-lookbook"))

    def test_action_amendment_is_not_a_global_requirement(self):
        history = [{"text": "保留人物服装；0293保留扶滑板动作，加入普通滑板。0289保留前倾伸臂。"}]
        result = execution_state.scoped_requirements(history, {"0289"})
        self.assertNotIn("滑板", json.dumps(result, ensure_ascii=False))
        self.assertIn("前倾伸臂", result[0]["text"])
        self.assertIn("保留人物服装", result[0]["text"])

    def test_receipt_uses_output_lineage_not_ordinal_claims(self):
        state = {"outputs": {"a": {"label": "0007"}, "b": {"label": "0016"},
                 "b2": {"label": "0016", "repair_of": "b", "root_id": "b"}},
                 "inspections": {"a": {"status": "pass"}, "b2": {"status": "uncertain"}}}
        receipt = execution_state.output_facts(state)
        self.assertIn("0007 [a]：已生成，返修 0 次", receipt)
        self.assertIn("0016 [b2]：已生成，返修 1 次", receipt)

    def test_input_only_inspection_does_not_trigger_output_receipt_or_override(self):
        state = {
            "outputs": {
                "img_1": {"label": "方案一"},
                "img_2": {"label": "方案二"},
            },
            "inspections": {"img_user_ref": {"status": "pass"}},
        }
        self.assertEqual(execution_state.output_facts(state), "")
        self.assertFalse(execution_state.contradicts_output_facts("已为你生成 2 张方案图，请查看。", state))
        self.assertEqual(execution_state.user_facing_output_summary(state), "")

    def test_normal_reply_after_output_inspection_is_not_overridden(self):
        state = {
            "outputs": {"img_1": {"label": "方案一"}, "img_2": {"label": "方案二"}},
            "inspections": {"img_1": {"status": "pass"}, "img_2": {"status": "pass"}},
        }
        self.assertFalse(execution_state.contradicts_output_facts("已为你生成方案一，请查看上方图片。", state))
        self.assertFalse(execution_state.contradicts_output_facts("已为你生成 2 张，第 3 张因超时未能交付。", state))
        self.assertFalse(execution_state.contradicts_output_facts("已生成 2 张，没有未交付项。", state))
        self.assertTrue(execution_state.contradicts_output_facts("第1张返修三次失败，没有交付", state))
        summary = execution_state.user_facing_output_summary(state)
        self.assertNotIn("img_1", summary)
        self.assertNotIn("返修", summary)
        self.assertNotIn("尚未完成检查", summary)

        fail_state = {
            "outputs": {"img_1": {"label": "海报"}},
            "inspections": {"img_1": {"status": "fail", "issues": [{"requirement": "红底", "evidence": "绿底"}]}},
        }
        self.assertTrue(execution_state.contradicts_output_facts("全部检查通过，请查看上方图片。", fail_state))
        self.assertFalse(execution_state.contradicts_output_facts("海报已生成，但背景色与要求有偏差，请确认是否调整。", fail_state))

    def test_short_clarification_answer_keeps_its_output_scope(self):
        history = execution_state.conversation_requirements([
            {"turn_id": "t", "type": "turn.started", "payload": {"text": "生成4张"}},
            {"turn_id": "t", "type": "input.required", "payload": {"question": "0265是否加入普通竖板？"}},
            {"turn_id": "t", "type": "input.answered", "payload": {"answer": "同意加入普通竖板"}},
        ], "t")
        self.assertNotIn("竖板", json.dumps(execution_state.scoped_requirements(history, {"0426"}), ensure_ascii=False))
        self.assertIn("同意加入普通竖板", json.dumps(execution_state.scoped_requirements(history, {"0265"}), ensure_ascii=False))

    def test_later_turn_cannot_change_an_older_output_contract(self):
        events = [{"turn_id": "t", "type": "turn.started", "payload": {"text": "红色背景"}},
                  {"turn_id": "later", "type": "turn.started", "payload": {"text": "蓝色背景"}}]
        self.assertNotIn("蓝色", json.dumps(execution_state.conversation_requirements(events, "t"), ensure_ascii=False))


class SubmissionRegressionTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.ctx = SimpleNamespace(user={"id": "u"}, session_id="s", turn_id="t", state={"request": "生成4张"})
        self.patches = [patch.object(store, "list_events", return_value=[]),
                        patch.object(store, "turn_characters", return_value=[]),
                        patch.object(store, "get_artifact", return_value=None),
                        patch.object(tools, "_artifact_bytes", side_effect=lambda ctx, rid: (b"x", rid)),
                        patch.object(tools, "check_reference_roles", AsyncMock(return_value=None)),
                        patch.object(tools, "check_submission", AsyncMock(return_value=None))]
        for p in self.patches:
            p.start()
            self.addCleanup(p.stop)

    async def test_numeric_role_keys_normalized_before_submission(self):
        async def capture(ctx, index, item, **kwargs):
            self.assertEqual(item["reference_roles"], {"person": "人物", "scene": "场景"})
            return {"id": "out", "index": index}
        with patch.object(tools, "_generate_one", capture):
            result = await tools.generate_image(self.ctx, {"images": [{"prompt": "商品照片",
                "reference_image_ids": ["person", "scene"], "reference_roles": {"1": "人物", "2": "场景"}}]})
        self.assertNotIn("error", result)

    async def test_rejected_request_is_explicitly_unsubmitted(self):
        with patch.object(tools, "_generate_one", AsyncMock()) as paid:
            result = await tools.generate_image(self.ctx, {"resolution": "8K", "images": [{"prompt": "x"}]})
        paid.assert_not_awaited()
        self.assertEqual((result["code"], result["submitted"]), ("submission_needs_confirmation", False))

    async def test_parallel_calls_cannot_overrun_turn_quantity(self):
        events = [{"turn_id": "t", "type": "turn.started", "payload": {"text": "生成1张"}}]
        paid_count = 0
        async def generate(ctx, index, item, **kw):
            nonlocal paid_count
            await asyncio.sleep(0.01)
            paid_count += 1
            return {"id": "out", "index": index}
        with patch.object(store, "list_events", return_value=events), patch.object(tools, "_generate_one", generate):
            results = await asyncio.gather(*[tools.generate_image(self.ctx, {"images": [{"prompt": "x"}]}) for _ in range(2)])
        self.assertEqual(paid_count, 1)
        self.assertEqual(sum("error" in result for result in results), 1)

    async def test_age_library_filter_does_not_silently_relax(self):
        self.ctx.state["request"] = "自动匹配4个不同的大童动作包，人物12岁"
        artifact = {"kind": "skill_ref", "meta": {"path": "assets/action-packs/originals/单人/男童/中童/0058.jpg"}}
        with patch.object(store, "get_artifact", return_value=artifact), \
             patch.object(tools, "_generate_one", AsyncMock()) as paid:
            result = await tools.generate_image(self.ctx, {"images": [{"prompt": "全身图", "reference_image_ids": ["pose"]}]})
            self.assertIn("clarification", result)
            question = result["clarification"]["question"]
            self.assertNotIn("pose", question)
            self.assertNotIn("尚未付费提交", question)
            self.assertIn("大童", question)
            self.assertIn("中童", question)
            paid.assert_not_awaited()
            self.ctx.state["request"] += "\n允许放宽动作库年龄分类"
            self.assertIsNone(tools._action_category_error(self.ctx, ["pose"]))
            self.ctx.state["request"] = "人物是大童，动作不限年龄"
            self.assertIsNone(tools._action_category_error(self.ctx, ["pose"]))

    async def test_user_can_request_more_than_two_repairs_across_resumes(self):
        self.ctx.state.update(images=4, skill_repair_limit=2, outputs={"out": {
            "label": "0293", "reference_image_ids": ["pose"]}},
            inspections={"out": {"status": "fail", "issues": [{"requirement": "手扶板", "evidence": "未接触"}]}},
            skill_reference_generations={("pose",): 1})
        async def generate(ctx, index, item, **kw):
            return {"id": "v" + str(ctx.state["images"]), "index": index}
        with patch.object(tools, "_generate_one", generate):
            for index in range(5):
                events = [{'seq': index + 1, 'turn_id': 't', 'type': 'input.answered',
                           'payload': {'answer': '返修0293，修正手接触'}}]
                self.ctx.state = {**execution_state.restore(execution_state.snapshot(self.ctx.state)),
                                  'request': '生成4张', 'current_request': '返修0293，修正手接触'}
                with patch.object(store, 'list_events', return_value=events):
                    result = await tools.generate_image(self.ctx, {'images': [{'prompt': '修正手接触',
                        'repair_of': 'out', 'reference_image_ids': ['pose']}]})
                self.assertNotIn('error', result)

    async def test_uncertain_inspection_never_authorizes_paid_repair(self):
        self.ctx.state.update(images=4, skill_repair_limit=2, outputs={"out": {"reference_image_ids": ["pose"]}},
                              inspections={"out": {"status": "uncertain"}})
        with patch.object(tools, "_generate_one", AsyncMock()) as paid:
            result = await tools.generate_image(self.ctx, {"images": [{"prompt": "修", "repair_of": "out",
                                                                      "reference_image_ids": ["pose"]}]})
        self.assertEqual(result['clarification']['confirmation_type'], 'repair')
        paid.assert_not_awaited()

    async def test_real_dimensions_and_scoped_contract_are_authoritative(self):
        data = io.BytesIO()
        Image.new("RGB", (1086, 1448)).save(data, format="PNG")
        contract = {"label": "0289", "prompt": "前倾伸臂", "user_requirements": [{"text": "保留前倾伸臂"}]}
        artifact = {"source_tool_call_id": "c", "meta": {"reference_image_ids": ["pose"], "submission_contract": contract}}
        response = SimpleNamespace(json=lambda: {"choices": [{"message": {"content": json.dumps({
            "status": "fail", "analysis": "没有滑板，768x1024", "issues": [
                {"requirement": "0293扶滑板", "evidence": "未见滑板"},
                {"requirement": "前倾伸臂", "evidence": "像素768x1024"}]}, ensure_ascii=False)}}]})
        with patch.object(store, "get_artifact", return_value=artifact), \
             patch.object(tools, "_artifact_bytes", return_value=(data.getvalue(), "a.png")), \
             patch.object(tools, "routed_chat_completion", AsyncMock(return_value=response)) as model:
            result = await tools.analyze_image(self.ctx, {"image_id": "out"})
        self.assertEqual(result["original_size"], {"width": 1086, "height": 1448})
        self.assertEqual(result["status"], "uncertain")
        self.assertEqual(result["issues"], [])
        text = model.call_args.args[1]["messages"][0]["content"][0]["text"]
        self.assertIn('"label": "0289"', text)
        self.assertIn("缩略预览", text)


class EngineContinuationRegressions(unittest.TestCase):
    setUp = fixtures.Agent2EngineTest.setUp
    tearDown = fixtures.Agent2EngineTest.tearDown
    _run = fixtures.Agent2EngineTest._run
    _durable_image_tools = fixtures.Agent2EngineTest._durable_image_tools

    def test_full_clarify_generate_inspect_repair_deliver_flow(self):
        output = Path(self.tmp.name) / "out.png"
        image = io.BytesIO()
        Image.new("RGB", (1086, 1448)).save(image, format="PNG")
        output.write_bytes(image.getvalue())
        patches, executed = self._durable_image_tools(output)
        self.tools["analyze_image"] = tools.build_tools()["analyze_image"]
        async def permission(ctx, args):
            ctx.state["skill_repair_limit"] = 2
            return {"ok": True}
        self.tools["permission"] = engine.Tool("permission", "", {}, permission)
        class Model:
            def __init__(self):
                self.step = 0
            async def stream(model, messages, specs):
                model.step += 1
                created = [json.loads(m["content"])["images"][0]["id"] for m in messages
                           if m.get("role") == "tool" and '"images":' in str(m.get("content"))
                           and json.loads(m["content"]).get("images")]
                steps = {
                    1: [("call", "permission", {}), ("call", "ask_user", {"question": "加入普通竖板？"})],
                    2: [("call", "generate_image", {"images": [{"prompt": "红色海报，保留竖板", "label": "海报"}]})],
                    3: [("call", "analyze_image", {"image_id": created[-1] if created else ""})],
                    4: [("call", "generate_image", {"images": [{"prompt": "红色海报，保留竖板", "repair_of": created[0] if created else ""}]})],
                    5: [("call", "analyze_image", {"image_id": created[-1] if created else ""})],
                    6: [("text", "第1张返修三次失败，没有交付")],
                }
                async for event in FakeModel([steps[model.step]]).stream(messages, specs):
                    if event[0] == "step":
                        for call in event[1].tool_calls:
                            call["id"] = str(model.step) + call["id"]
                    yield event
        checks = iter([
            {"status": "fail", "analysis": "应为红色", "issues": [{"requirement": "红色海报", "evidence": "背景为绿色"}]},
            {"status": "pass", "analysis": "红色背景", "issues": []}])
        async def inspect(*args, **kwargs):
            return SimpleNamespace(json=lambda: {"choices": [{"message": {"content": json.dumps(next(checks), ensure_ascii=False)}}]})
        model = Model()
        with patches[0], patches[1], patches[2], patch.object(tools, "routed_chat_completion", inspect):
            self._run(model, "生成1张红色海报")
            turn = store.get_active_turn(self.session["id"])
            row = store.get_turn(turn["id"], "u1")
            with patch.object(service, "model_factory", lambda: model):
                events = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, row, "同意加入普通竖板"))))
                self.assertEqual(len(executed), 1)
                self.assertEqual(events[-1]['type'], 'input.required')
                row = store.get_turn(turn['id'], 'u1')
                events = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, row, '返修这张图'))))
        self.assertEqual(len(executed), 2)
        self.assertEqual(events[-1]["type"], "turn.finished")
        final_text = events[-1]["payload"]["text"]
        self.assertIn("已为你生成 1 张图片", final_text)
        self.assertIn("细节优化", final_text)
        self.assertNotIn("三次", final_text)
        self.assertNotIn("没有交付", final_text)
        self.assertNotIn("img_", final_text)
        self.assertNotIn("尚未完成检查", final_text)
        self.assertNotIn("返修", final_text)

    def test_legacy_waiting_turn_recovers_skill_and_paid_counts_without_jobs(self):
        events = [
            {"turn_id": "t", "type": "tool.finished", "payload": {"tool": "load_skill", "ok": True,
                "result": {"name": "kids-lookbook"}}},
            {"turn_id": "t", "type": "tool.started", "payload": {"tool": "generate_image", "call_id": "c",
                "args": {"images": [{"prompt": "x", "reference_image_ids": ["p"]}]}}},
            {"turn_id": "t", "type": "tool.finished", "payload": {"tool": "generate_image", "call_id": "c",
                "result": {"images": [], "failed": [{"error": "provider failed"}]}}},
            {"turn_id": "t", "type": "tool.finished", "payload": {"tool": "generate_image", "call_id": "other",
                "result": {"error": "preflight rejected"}}},
        ]
        with patch.object(store, "list_events", return_value=events), \
             patch.object(tools, "_load_skill", return_value=SimpleNamespace()), \
             patch.object(tools, "self_check_repairs", return_value=2):
            state = execution_state.restore(service._legacy_execution(self.user, self.session["id"], "t"))
        self.assertEqual(state["skill_repair_limit"], 2)
        self.assertEqual(state["images"], 1)
        self.assertEqual(state["skill_reference_generations"], {("p",): 1})

    def test_two_clarifications_preserve_execution_state_and_all_answers(self):
        async def prepare(ctx, args):
            ctx.state.update(images=4, skill_repair_limit=2, skill_reference_generations={("p",): 1})
            return {"ready": True}
        async def inspect(ctx, args):
            self.assertEqual(ctx.state["images"], 4)
            self.assertEqual(ctx.state["skill_repair_limit"], 2)
            self.assertEqual(ctx.state["skill_reference_generations"], {("p",): 1})
            self.assertIn("允许普通翘板", ctx.state["request"])
            self.assertIn("保留竖板", ctx.state["request"])
            return {"ok": True}
        self.tools["prepare"] = engine.Tool("prepare", "", {}, prepare)
        self.tools["inspect"] = engine.Tool("inspect", "", {}, inspect)
        self._run(FakeModel([[('call', 'prepare', {}), ('call', 'ask_user', {'question': '道具？'})]]), "生成4张")
        with store._connect() as conn:
            row = dict(conn.execute("SELECT * FROM agent2_turns WHERE session_id=?", (self.session["id"],)).fetchone())
        with patch.object(service, "model_factory", lambda: FakeModel([[('call', 'ask_user', {'question': '竖板？'})]])):
            asyncio.run(_collect(service.resume_turn(self.user, self.session, row, "允许普通翘板")))
        row = store.get_turn(row["id"], "u1")
        with patch.object(service, "model_factory", lambda: FakeModel([[('call', 'inspect', {})], [('text', '已记录')]])):
            events = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, row, "保留竖板"))))
        self.assertEqual(events[-1]["type"], "turn.finished")

    def test_pre_payment_rejection_is_corrected_not_finished_or_paid_twice(self):
        async def submit(ctx, args):
            if not args.get("fixed"):
                return {"error": "编号错误", "code": "submission_rejected", "submitted": False}
            self.calls.append(args)
            return {"images": [{"id": "out"}]}
        self.tools["generate_image"].handler = submit
        model = FakeModel([[('call', 'generate_image', {})], [('text', '请重新发送')],
                           [('call', 'generate_image', {'fixed': True})], [('text', '已生成')]])
        events = self._run(model, "生成1张")
        self.assertEqual(len(self.calls), 1)
        self.assertEqual(events[-1]["type"], "turn.finished")

    def test_pre_payment_correction_is_bounded(self):
        async def reject(ctx, args):
            return {"error": "预检不可用", "code": "submission_rejected", "submitted": False}
        self.tools["generate_image"].handler = reject
        model = FakeModel([[('call', 'generate_image', {})]] + [[('text', '请重试')]] * 3)
        events = self._run(model, "生成1张")
        self.assertEqual(events[-1]["type"], "turn.failed")
        self.assertEqual(len(self.calls), 0)

    def test_preflight_confirmation_is_not_a_failed_paid_execution(self):
        async def generate(ctx, args):
            if not args.get("confirmed"):
                return {"error": "用途需要确认，尚未提交", "clarification": {
                    "question": "人物年龄与目标年龄不同，是否保留原用途？",
                    "options": ["确认按原来指定的用途使用", "更正"]}}
            self.calls.append(args)
            return {"images": [{"id": "out"}]}
        self.tools["generate_image"].handler = generate
        events = self._run(FakeModel([[('call', 'generate_image', {})]]), "生成1张人物图")
        turn = store.get_turn(events[-1]["turn_id"], "u1")
        state = json.loads(turn["engine_state"])["execution"]
        self.assertFalse(state["execution_attempted"])
        self.assertFalse(state["execution_failed"])
        model = FakeModel([[('text', '此前请求尚未提交；我会保留原定设置继续生成。')],
                           [('call', 'generate_image', {'confirmed': True})], [('text', '已生成')]])
        with patch.object(service, "model_factory", lambda: model):
            resumed = _events(asyncio.run(_collect(service.resume_turn(
                self.user, self.session, turn, "确认按原来指定的用途使用"))))
        self.assertEqual(resumed[-1]["type"], "turn.finished")
        self.assertEqual(len(self.calls), 1)
        self.assertIn("message.reset", [e["type"] for e in resumed])

    def test_quality_caveat_cannot_hide_missing_execution_after_confirmation(self):
        events = self._run(FakeModel([[('call', 'ask_user', {'question': '保留人物参考并替换动作？'})]]),
                           "生成1张人物图")
        turn = store.get_turn(events[-1]["turn_id"], "u1")
        model = FakeModel([
            [('text', '收到。我会保留这张人物参考，动作包会换成兼容场景的动作。无法保证保留原人物身份。')],
            [('call', 'generate_image', {'images': [{'prompt': '人物图'}]})], [('text', '已生成')]])
        with patch.object(service, "model_factory", lambda: model):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, turn, "保留人物，允许替换动作"))))
        self.assertEqual(len(self.calls), 1)
        self.assertEqual(resumed[-1]["type"], "turn.finished")
        self.assertIn("message.reset", [e["type"] for e in resumed])

    def test_repeated_acknowledgement_cannot_finish_as_delivered(self):
        events = self._run(FakeModel([[('call', 'ask_user', {'question': '继续按原用途？'})]]), "生成1张人物图")
        turn = store.get_turn(events[-1]["turn_id"], "u1")
        model = FakeModel([[('text', '已确认，无法保证人物完全一致。')]] * 2)
        with patch.object(service, "model_factory", lambda: model):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, turn, "确认继续"))))
        self.assertEqual(resumed[-1]["type"], "turn.failed")
        self.assertEqual(len(model.seen), 2)
        self.assertEqual(self.calls, [])

    def test_confirmation_can_ask_for_missing_material_without_submitting(self):
        events = self._run(FakeModel([[('call', 'ask_user', {'question': '人物图不清楚，怎么办？'})]]), "生成1张人物图")
        turn = store.get_turn(events[-1]["turn_id"], "u1")
        model = FakeModel([[('call', 'ask_user', {'question': '请上传清晰人物图'})]])
        with patch.object(service, "model_factory", lambda: model):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, turn, "我重新上传"))))
        self.assertEqual(resumed[-1]["type"], "input.required")
        self.assertEqual(self.calls, [])

    def test_user_cancellation_after_question_never_requires_generation(self):
        events = self._run(FakeModel([[('call', 'ask_user', {'question': '人物图用途？'})]]), "生成1张人物图")
        turn = store.get_turn(events[-1]["turn_id"], "u1")
        model = FakeModel([[('text', '好的，停止本次生成，没有提交新任务。')]])
        with patch.object(service, "model_factory", lambda: model):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, turn, "不要生成，先别做"))))
        self.assertEqual(resumed[-1]["type"], "turn.finished")
        self.assertEqual(self.calls, [])

    def test_cancel_after_preflight_conflict_does_not_force_a_resubmit(self):
        async def preflight(ctx, args):
            return {"error": "年龄用途冲突", "clarification": {"question": "确认人物用途？"}}
        self.tools["generate_image"].handler = preflight
        events = self._run(FakeModel([[('call', 'generate_image', {})]]), "生成1张人物图")
        turn = store.get_turn(events[-1]["turn_id"], "u1")
        model = FakeModel([[('text', '好的，不再生成，没有新任务。')]])
        with patch.object(service, "model_factory", lambda: model):
            resumed = _events(asyncio.run(_collect(service.resume_turn(self.user, self.session, turn, "不要生成，先别做"))))
        self.assertEqual(resumed[-1]["type"], "turn.finished")
        self.assertEqual(len(model.seen), 1)
        self.assertEqual(self.calls, [])
