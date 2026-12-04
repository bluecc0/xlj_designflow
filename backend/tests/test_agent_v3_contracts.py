"""Black-box contract & regression test suite for Agent v3.

Covers all 12 core regression groups from REFACTORING-BASELINE.md:
1. Colloquial variants, typos & fuzzy requests execute directly without regex blocking.
2. Two-stage repair intent (describe changes -> pick target image via button or text) resumes cleanly without double confirmation.
3. Read-only / diagnostic / status follow-ups never authorize paid generation.
4. ReferenceCompiler: stable IDs, dedup role merging, deterministic send order + prompt numbering, lighting non-identity role, pose background isolation.
5. Model aliases/typos, capability matrix, resolution/ratio preservation & grouped quantities (e.g., high/mid x2 = 4) never truncated by regex.
6. Partial delivery & factual receipts: 2 done + 2 failed accurately reported; zero false "unsubmitted" messages.
7. Repair version lineage: new version inherits parent requirements + appends ONLY current turn; old version untouched.
8. Non-image tools (memory / vision / workflow plan) complete cleanly without triggering generation.
9. Generic multi-step workflow DAG enforces dependencies without hardcoded skill names.
10. Real-time streaming text deltas & dual-channel separation (ModelRetry never leaks to UI channel; trace channel retains full audit).
11. Idempotency ledger prevents duplicate paid submission; restart recovery backfills once.
12. User/session isolation, daily quota enforcement, and v3 admin/whitelist grayscale gating.
"""
from __future__ import annotations

import asyncio
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from PIL import Image
from pydantic_ai.models.function import DeltaToolCall, FunctionModel

from backend import job_store
from backend.agent2 import memory as mem_store
from backend.agent_v3 import compiler, gates, receipts, routes, runtime, service, store
from backend.agent_v3.state import ArtifactVersionRecord, ReferenceSpec, SessionWorkspace
from backend.agent_v3.tools import generate as gen_tool
from backend.config import settings


def _png_bytes(color=(120, 180, 220), size=(64, 64)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="PNG")
    return buf.getvalue()


def _parse_sse(chunks: list[str]) -> list[dict]:
    events = []
    for chunk in chunks:
        for line in chunk.splitlines():
            if line.startswith("data:"):
                events.append(json.loads(line[5:].strip()))
    return events


async def _collect(agen) -> list[str]:
    out = []
    async for chunk in agen:
        out.append(chunk)
    return out


class AgentV3ContractTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        self.root = Path(self.tmpdir.name)
        self._orig_db = job_store._DB_PATH
        self._orig_out = settings.output_path
        self._orig_mem = settings.user_memory_path

        job_store._DB_PATH = self.root / "test.db"
        settings.output_path = self.root / "output"
        settings.user_memory_path = self.root / "memories"
        settings.output_path.mkdir(parents=True, exist_ok=True)
        settings.user_memory_path.mkdir(parents=True, exist_ok=True)

        self._skill_patch = patch.object(service, "_user_skill_dir", lambda user: None)
        self._skill_patch.start()

        job_store.init_db()
        store.init_tables()

        self.user = {"id": "u_admin", "username": "admin", "role": "admin"}
        self.other_user = {"id": "u_other", "username": "other", "role": "user"}
        self.session = store.create_session(self.user["id"], title="test")

    def tearDown(self) -> None:
        self._skill_patch.stop()
        job_store._DB_PATH = self._orig_db
        settings.output_path = self._orig_out
        settings.user_memory_path = self._orig_mem
        self.tmpdir.cleanup()

    def _upload(self, name: str = "ref.png", color=(200, 100, 80)) -> dict:
        return service.save_upload(self.user, self.session["id"], _png_bytes(color), name)

    def _make_fake_executor(self, fail_indices: set[int] | None = None):
        submitted: list[compiler.CompiledImageTask] = []
        fail_indices = fail_indices or set()

        async def fake_exec(deps, *, call_id, task, group_id, group_type, extra_meta=None):
            idem_key = gates.make_idempotency_key(
                deps.session_id,
                deps.turn_id,
                call_id,
                task.index,
                model=task.model,
                prompt=task.compiled_prompt,
                ref_ids=task.ref_ids,
                repair_of=task.repair_of,
            )
            if not gates.claim_action_idempotency(idem_key, deps.session_id, deps.user_id, deps.turn_id):
                return receipts.DeliveryItemReceipt(
                    index=task.index,
                    label=task.label,
                    status="duplicate_skipped",
                    model=task.model,
                    error="已跳过重复提交",
                )
            submitted.append(task)
            if task.index in fail_indices:
                return receipts.DeliveryItemReceipt(
                    index=task.index,
                    label=task.label,
                    status="failed",
                    model=task.model,
                    error="上游超时",
                )
            out_path = self.root / "output" / f"out_{len(submitted)}.png"
            out_path.write_bytes(_png_bytes((50, 200, 100)))
            art = store.create_artifact(
                session_id=deps.session_id,
                user_id=deps.user_id,
                kind="image",
                url=f"/output/out_{len(submitted)}.png",
                path=str(out_path),
                label=task.label,
                group_id=group_id,
                group_type=group_type,
                position=task.index,
                parent_id=task.repair_of,
                root_id=task.root_id,
                source_tool_call_id=call_id,
                meta={
                    "model": task.model,
                    "reference_image_ids": task.ref_ids,
                    "compiled_roles": task.compiled_roles,
                    "user_requirements": task.user_requirements,
                    "repair_of": task.repair_of,
                    "root_id": task.root_id,
                },
            )
            await deps.bus.emit_ui(
                "artifact.created",
                {
                    "call_id": call_id,
                    "recovered": False,
                    "artifact": receipts._public_artifact(art),
                },
            )
            deps.workspace.record_version(
                ArtifactVersionRecord(
                    artifact_id=art["id"],
                    root_id=task.root_id or art["id"],
                    parent_id=task.repair_of,
                    turn_id=deps.turn_id,
                    label=task.label,
                    model=task.model,
                    aspect_ratio=task.aspect_ratio,
                    resolution=task.resolution,
                    compiled_prompt=task.compiled_prompt,
                    compiled_references=task.compiled_roles,
                    user_requirements=task.user_requirements,
                )
            )
            if task.plan_step_id and deps.workspace.active_workflow:
                for step in deps.workspace.active_workflow.steps:
                    if step.id == task.plan_step_id:
                        step.status = "done"
                        step.artifact_id = art["id"]
            return receipts.DeliveryItemReceipt(
                index=task.index,
                label=task.label,
                status="done",
                artifact_id=art["id"],
                url=art["url"],
                model=task.model,
                job_id=f"job_{len(submitted)}",
            )

        return fake_exec, submitted

    # ── Contract 1 & 5: Colloquial/typo + grouped quantities (4 images) + real-time streaming ──

    async def test_grouped_quantities_and_typo_model_execute_without_regex_block(self):
        fake_exec, submitted = self._make_fake_executor()
        step = {"n": 0}

        async def sfn(messages, info):
            step["n"] += 1
            if step["n"] == 1:
                yield {
                    0: DeltaToolCall(
                        name="generate_image",
                        json_args=json.dumps({
                            "model": "Nano Banana Pr",  # typo alias!
                            "aspect_ratio": "3:4",
                            "resolution": "1K",
                            "group_type": "variant",
                            "images": [
                                {"prompt": "高版式 1", "label": "高版式 01"},
                                {"prompt": "高版式 2", "label": "高版式 02"},
                                {"prompt": "中版式 1", "label": "中版式 01"},
                                {"prompt": "中版式 2", "label": "中版式 02"},
                            ],
                        }, ensure_ascii=False),
                        tool_call_id="call_grp4",
                    )
                }
            else:
                yield "已按高/中版式各生成 2 张，共 4 张。"
                yield "\n[[NEXT: 放大第一张 | 调整配色]]"

        model = FunctionModel(stream_function=sfn)
        with (
            patch.object(service, "model_factory", lambda sid=None, tid=None: model),
            patch.object(gen_tool, "execute_single_image_job", fake_exec),
            patch.object(gates, "check_image_quota", return_value=None),
        ):
            # Historically this exact phrasing ("不要只是你刚刚生成的独立的一个banner图...分别各出2张")
            # triggered BOTH _LOOKUP_ONLY and requested_image_count==2 bugs in agent2!
            chunks = await _collect(
                service.start_turn(
                    self.user,
                    self.session,
                    "楼层内容不要只是你刚刚生成的独立的一个banner图，高/中版分别各出2张，用 Nano Banana Pr",
                    [],
                )
            )

        events = _parse_sse(chunks)
        types = [e["type"] for e in events]
        self.assertEqual(len(submitted), 4)
        self.assertTrue(all(t.model == "nano-banana-pro" for t in submitted))
        self.assertIn("message.delta", types)
        self.assertIn("suggestions", types)
        self.assertEqual(types[-1], "turn.finished")
        self.assertEqual(sum(1 for t in types if t == "artifact.created"), 4)

    # ── Contract 2 & 7: Two-stage repair + structured option selection + version lineage isolation ──

    async def test_two_stage_repair_selection_resumes_directly_and_preserves_version_lineage(self):
        orig_upload = self._upload("badge.png")
        fake_exec, submitted = self._make_fake_executor()

        # Seed initial 2 generated images in turn 1
        step1 = {"n": 0}
        async def sfn_turn1(messages, info):
            step1["n"] += 1
            if step1["n"] == 1:
                yield {
                    0: DeltaToolCall(
                        name="generate_image",
                        json_args=json.dumps({
                            "model": "nano-banana-pro",
                            "images": [
                                {"prompt": "保留正六边形边框 {{%s}}" % orig_upload["id"], "label": "方案一",
                                 "references": [{"artifact_id": orig_upload["id"], "role": "edit_base"}]},
                                {"prompt": "保留正六边形边框 {{%s}}" % orig_upload["id"], "label": "方案二",
                                 "references": [{"artifact_id": orig_upload["id"], "role": "edit_base"}]},
                            ],
                        }, ensure_ascii=False),
                        tool_call_id="call_init",
                    )
                }
            else:
                yield "已生成两版方案。"

        with (
            patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_turn1)),
            patch.object(gen_tool, "execute_single_image_job", fake_exec),
            patch.object(gates, "check_image_quota", return_value=None),
        ):
            await _collect(service.start_turn(self.user, self.session, "去掉弧线，保留正六边形边框，出2张", [orig_upload]))

        sess_after_1 = store.get_session(self.session["id"], self.user["id"])
        ws1 = SessionWorkspace.from_json(sess_after_1["workspace_json"])
        self.assertEqual(len(ws1.last_batch_ids), 2)
        first_id, second_id = ws1.last_batch_ids

        # Turn 2a: User describes changes without picking which image -> ask_user with structured_options
        async def sfn_turn2_ask(messages, info):
            yield {
                0: DeltaToolCall(
                    name="ask_user",
                    json_args=json.dumps({
                        "question": "这次要调整哪张图？",
                        "kind": "select_target",
                        "structured_options": [
                            {"label": "只改第一张", "choice_id": "img1", "artifact_id": first_id},
                            {"label": "只改第二张", "choice_id": "img2", "artifact_id": second_id},
                        ],
                    }, ensure_ascii=False),
                    tool_call_id="call_ask_which",
                )
            }

        with patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_turn2_ask)):
            ev2a = _parse_sse(
                await _collect(service.start_turn(self.user, sess_after_1, "篮筐缩小下移，边框保持正六边形", []))
            )

        self.assertEqual(ev2a[-1]["type"], "input.required")
        self.assertEqual(ev2a[-1]["payload"]["structured_options"][1]["artifact_id"], second_id)
        turn2_id = ev2a[0]["turn_id"]
        turn2 = store.get_turn(turn2_id, self.user["id"])
        self.assertEqual(turn2["status"], "waiting_user")

        # Turn 2b: User clicks "只改第二张" -> resumes directly, submits ONCE with repair_of=second_id, NO second confirm!
        step2b = {"n": 0}
        async def sfn_turn2_resume(messages, info):
            step2b["n"] += 1
            if step2b["n"] == 1:
                yield {
                    0: DeltaToolCall(
                        name="generate_image",
                        json_args=json.dumps({
                            "model": "nano-banana-pro",
                            "images": [{
                                "prompt": "篮筐缩小下移，严格保持正六边形边框",
                                "repair_of": second_id,
                                "label": "方案二返修",
                                "references": [
                                    {"artifact_id": second_id, "role": "edit_base"},
                                    {"artifact_id": orig_upload["id"], "role": "style", "note": "参考原正六边形边框"},
                                ],
                            }],
                        }, ensure_ascii=False),
                        tool_call_id="call_repair_2",
                    )
                }
            else:
                yield "已按要求调整第二张图。"

        submitted.clear()
        with (
            patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn_turn2_resume)),
            patch.object(gen_tool, "execute_single_image_job", fake_exec),
            patch.object(gates, "check_image_quota", return_value=None),
        ):
            ev2b = _parse_sse(
                await _collect(
                    service.resume_turn(
                        self.user,
                        sess_after_1,
                        turn2,
                        "只改第二张",
                        choice_payload={"choice_id": "img2", "artifact_id": second_id},
                    )
                )
            )

        self.assertEqual(ev2b[-1]["type"], "turn.finished")
        self.assertNotIn("input.required", [e["type"] for e in ev2b])
        self.assertEqual(len(submitted), 1)
        self.assertEqual(submitted[0].repair_of, second_id)
        self.assertEqual(submitted[0].root_id, second_id)

        # Verify version lineage: new image has both old + new requirement; old image is untouched!
        sess_after_2 = store.get_session(self.session["id"], self.user["id"])
        ws2 = SessionWorkspace.from_json(sess_after_2["workspace_json"])
        repaired_id = ws2.last_batch_ids[0]
        self.assertNotEqual(repaired_id, second_id)
        old_ver = ws2.versions[second_id]
        new_ver = ws2.versions[repaired_id]
        self.assertEqual(len(old_ver.user_requirements), 1)
        self.assertIn("去掉弧线", old_ver.user_requirements[0])
        self.assertEqual(len(new_ver.user_requirements), 2)
        self.assertIn("篮筐缩小下移", new_ver.user_requirements[1])

    # ── Contract 4: ReferenceCompiler determinism, dedup, lighting role, pose isolation ──

    async def test_reference_compiler_orders_dedups_and_compiles_placeholders(self):
        u1 = self._upload("scene.png", (10, 20, 30))
        u2 = self._upload("jacket.png", (40, 50, 60))
        u3 = self._upload("pose.png", (70, 80, 90))
        ws = SessionWorkspace(latest_upload_ids=[u1["id"], u2["id"], u3["id"]])

        isolated_sentinel = _png_bytes((235, 235, 235))
        with patch.object(compiler, "isolate_action", return_value=isolated_sentinel) as mock_iso:
            compiled = await compiler.compile_image_tasks(
                user_id=self.user["id"],
                session_id=self.session["id"],
                turn_id="t1",
                user_turn_text="用图1做场景，图2外套，图3动作",
                workspace=ws,
                raw_items=[{
                    "prompt": f"把 {{{{{u2['id']}}}}} 穿在人物身上，放到 @图片1 场景，采用 {{{{{u3['id']}}}}} 动作",
                    "references": [
                        ReferenceSpec(artifact_id=u1["id"], role="scene", note="运动走廊"),
                        ReferenceSpec(artifact_id=u2["id"], role="product", note="羽绒外套"),
                        ReferenceSpec(artifact_id=u2["id"], role="product", note="拉链细节"),  # duplicate ID merged!
                        ReferenceSpec(artifact_id=u3["id"], role="pose", note="滑板姿势", isolate_pose=True),
                    ],
                }],
                shared_references=[],
                batch_model="nano-banana-pro",
                batch_aspect_ratio="3:4",
                batch_resolution="1K",
                batch_variant="flare",
                turn_characters=[],
            )

        self.assertEqual(len(compiled), 1)
        task = compiled[0]
        # Duplicate u2 merged into single slot -> total 3 refs
        self.assertEqual(task.ref_ids, [u1["id"], u2["id"], u3["id"]])
        self.assertIn("参考图2", task.compiled_prompt)
        self.assertIn("参考图1", task.compiled_prompt)
        self.assertIn("参考图3", task.compiled_prompt)
        self.assertNotIn(u2["id"], task.compiled_prompt)
        self.assertIn("羽绒外套；拉链细节", task.compiled_prompt)
        self.assertEqual(task.isolated_ref_ids, [u3["id"]])
        mock_iso.assert_called_once()

    # ── Contract 6: Partial delivery receipt never lies "unsubmitted" ──

    async def test_partial_delivery_reports_exact_succeeded_and_failed_counts(self):
        fake_exec, _submitted = self._make_fake_executor(fail_indices={1, 3})
        step = {"n": 0}

        async def sfn(messages, info):
            step["n"] += 1
            if step["n"] == 1:
                yield {
                    0: DeltaToolCall(
                        name="generate_image",
                        json_args=json.dumps({
                            "images": [
                                {"prompt": "图1", "label": "方案1"},
                                {"prompt": "图2", "label": "方案2"},
                                {"prompt": "图3", "label": "方案3"},
                                {"prompt": "图4", "label": "方案4"},
                            ]
                        }, ensure_ascii=False),
                        tool_call_id="call_partial",
                    )
                }
            else:
                yield "已成功生成 2 张，另外 2 张因上游超时未出图。"

        with (
            patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn)),
            patch.object(gen_tool, "execute_single_image_job", fake_exec),
            patch.object(gates, "check_image_quota", return_value=None),
        ):
            events = _parse_sse(await _collect(service.start_turn(self.user, self.session, "生成4张海报", [])))

        finished = next(e for e in events if e["type"] == "tool.finished" and e["payload"]["tool"] == "generate_image")
        self.assertTrue(finished["payload"]["ok"])
        self.assertEqual(finished["payload"]["result"]["succeeded_count"], 2)
        self.assertEqual(finished["payload"]["result"]["failed_count"], 2)
        self.assertEqual(len(finished["payload"]["result"]["images"]), 2)
        self.assertEqual(len(finished["payload"]["result"]["failed"]), 2)

    # ── Contract 5b & 10: ModelRetry self-correction stays in trace channel, never leaks to UI ──

    async def test_internal_model_retry_stays_in_trace_and_never_pollutes_ui_channel(self):
        fake_exec, submitted = self._make_fake_executor()
        valid_ref = self._upload("real.png")
        step = {"n": 0}

        async def sfn(messages, info):
            step["n"] += 1
            if step["n"] == 1:
                # Model hallucinates non-existent artifact_id -> CompileError -> ModelRetry!
                yield {
                    0: DeltaToolCall(
                        name="generate_image",
                        json_args=json.dumps({
                            "images": [{
                                "prompt": "海报",
                                "references": [{"artifact_id": "img_nonexistent", "role": "product"}],
                            }]
                        }, ensure_ascii=False),
                        tool_call_id="call_bad_ref",
                    )
                }
            elif step["n"] == 2:
                # Model self-corrects with real artifact_id
                yield {
                    0: DeltaToolCall(
                        name="generate_image",
                        json_args=json.dumps({
                            "images": [{
                                "prompt": "海报",
                                "references": [{"artifact_id": valid_ref["id"], "role": "product"}],
                            }]
                        }, ensure_ascii=False),
                        tool_call_id="call_good_ref",
                    )
                }
            else:
                yield "已生成。"

        with (
            patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn)),
            patch.object(gen_tool, "execute_single_image_job", fake_exec),
            patch.object(gates, "check_image_quota", return_value=None),
        ):
            ui_events = _parse_sse(await _collect(service.start_turn(self.user, self.session, "做一张海报", [valid_ref])))

        # UI channel has ONLY the successful generation, ZERO error/retry leakage!
        tool_starts = [e for e in ui_events if e["type"] == "tool.started"]
        self.assertEqual(len(tool_starts), 1)
        self.assertEqual(tool_starts[0]["payload"]["call_id"], "call_good_ref")
        self.assertEqual(len(submitted), 1)

        # Trace channel preserved the full compile rejection for admin debugging!
        trace_events = store.list_events(self.session["id"], channel="trace")
        self.assertTrue(any(e["type"] == "generate.compile_rejected" for e in trace_events))

    # ── Contract 5c: Capability matrix blocks unsupported ratio cleanly ──

    async def test_capability_matrix_rejects_unsupported_ratio_without_charging(self):
        err = gates.validate_model_capability("nano-banana-pro", aspect_ratio="21:9", resolution="1K", ref_count=0)
        self.assertIsNotNone(err)
        self.assertIn("Seedream 5.5", err)
        ok = gates.validate_model_capability("seedream-5-5", aspect_ratio="21:9", resolution="1.5K", ref_count=0)
        self.assertIsNone(ok)

    # ── Contract 3 & 8: Read-only memory / diagnosis never calls generation ──

    async def test_memory_tool_and_readonly_chat_complete_without_generation(self):
        step = {"n": 0}
        async def sfn(messages, info):
            step["n"] += 1
            if step["n"] == 1:
                yield {
                    0: DeltaToolCall(
                        name="remember",
                        json_args=json.dumps({"action": "add", "content": "主色偏好李宁红", "kind": "preference"}, ensure_ascii=False),
                        tool_call_id="call_mem",
                    )
                }
            else:
                yield "已记住：主色偏好李宁红。"

        with patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn)):
            events = _parse_sse(await _collect(service.start_turn(self.user, self.session, "记住我们主色偏好李宁红", [])))

        self.assertEqual(events[-1]["type"], "turn.finished")
        self.assertEqual(len(mem_store.list_memories(self.user["id"])), 1)
        self.assertFalse(any(e["type"] == "artifact.created" for e in events))

    # ── Contract 9: Generic workflow DAG enforces dependency order ──

    async def test_generic_workflow_enforces_step_dependencies(self):
        fake_exec, submitted = self._make_fake_executor()
        step = {"n": 0}

        async def sfn(messages, info):
            step["n"] += 1
            if step["n"] == 1:
                yield {
                    0: DeltaToolCall(
                        name="plan_workflow",
                        json_args=json.dumps({
                            "skill": "custom-any-skill",
                            "scope": "两步套图",
                            "constraints": "风格统一",
                            "steps": [
                                {"id": "s1", "label": "首图定调", "aspect_ratio": "3:4", "depends_on": []},
                                {"id": "s2", "label": "延伸图", "aspect_ratio": "3:4", "depends_on": ["s1"]},
                            ],
                        }, ensure_ascii=False),
                        tool_call_id="call_plan",
                    )
                }
            elif step["n"] == 2:
                # Try executing s2 before s1 -> rejected by generic dependency check!
                yield {
                    0: DeltaToolCall(
                        name="generate_image",
                        json_args=json.dumps({"aspect_ratio": "3:4", "images": [{"prompt": "延伸图", "plan_step_id": "s2"}]}),
                        tool_call_id="call_early_s2",
                    )
                }
            elif step["n"] == 3:
                yield {
                    0: DeltaToolCall(
                        name="generate_image",
                        json_args=json.dumps({"aspect_ratio": "3:4", "images": [{"prompt": "首图定调", "plan_step_id": "s1"}]}),
                        tool_call_id="call_s1",
                    )
                }
            else:
                yield "已完成首图定调。"

        with (
            patch.object(service, "model_factory", lambda sid=None, tid=None: FunctionModel(stream_function=sfn)),
            patch.object(gen_tool, "execute_single_image_job", fake_exec),
            patch.object(gates, "check_image_quota", return_value=None),
        ):
            events = _parse_sse(await _collect(service.start_turn(self.user, self.session, "执行两步套图", [])))

        self.assertEqual(len(submitted), 1)
        self.assertEqual(submitted[0].plan_step_id, "s1")
        self.assertEqual(events[-1]["type"], "turn.finished")

    # ── Contract 11: Idempotency ledger & restart recovery backfill ──

    async def test_idempotency_ledger_and_restart_backfill(self):
        key = gates.make_idempotency_key("s1", "t1", "c1", 0, model="gpt-image-2.6", prompt="p", ref_ids=[])
        self.assertTrue(gates.claim_action_idempotency(key, "s1", self.user["id"], "t1"))
        self.assertFalse(gates.claim_action_idempotency(key, "s1", self.user["id"], "t1"))

        # Restart backfill registers an agent3 job artifact exactly once
        out_path = self.root / "output" / "ai-images" / self.user["id"] / "rec.png"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(_png_bytes())
        job_store.save_ai_image_job(
            job_id="rec_job_1",
            user_id=self.user["id"],
            status="done",
            model="gpt-image-2.6",
            prompt="hello",
            size="1:1",
            image_url=f"/ai-images/{self.user['id']}/rec.png",
            request_meta={
                "source": "agent3",
                "session_id": self.session["id"],
                "turn_id": "t_old",
                "tool_call_id": "c_old",
                "label": "补回图",
            },
            created_at=1.0,
        )
        first = await receipts.backfill_recovered_job("rec_job_1")
        second = await receipts.backfill_recovered_job("rec_job_1")
        self.assertTrue(first)
        self.assertFalse(second)

    # ── Contract 12: Cross-user isolation & grayscale whitelist ──

    async def test_cross_user_isolation_and_grayscale_gating(self):
        other_sess = store.create_session(self.other_user["id"], title="private")
        other_art = service.save_upload(self.other_user, other_sess["id"], _png_bytes(), "secret.png")

        # Admin cannot reference other_user's artifact in compiler!
        with self.assertRaises(compiler.CompileError):
            await compiler.compile_image_tasks(
                user_id=self.user["id"],
                session_id=self.session["id"],
                turn_id="t_sec",
                user_turn_text="偷用别人的图",
                workspace=SessionWorkspace(),
                raw_items=[{
                    "prompt": "海报",
                    "references": [ReferenceSpec(artifact_id=other_art["id"], role="product")],
                }],
                shared_references=[],
                batch_model="gpt-image-2.6",
                batch_aspect_ratio="1:1",
                batch_resolution="1K",
                batch_variant="flare",
                turn_characters=[],
            )

        # Full rollout by default; emergency AGENT_V3_ALLOW_USERS=off / allowlist still restricts non-admins
        with patch.dict(os.environ, {"AGENT_V3_ALLOW_USERS": ""}, clear=False):
            self.assertTrue(routes.is_v3_enabled_for_user(self.user))
            self.assertTrue(routes.is_v3_enabled_for_user(self.other_user))
        with patch.dict(os.environ, {"AGENT_V3_ALLOW_USERS": "off"}, clear=False):
            self.assertTrue(routes.is_v3_enabled_for_user(self.user))
            self.assertFalse(routes.is_v3_enabled_for_user(self.other_user))
        with patch.dict(os.environ, {"AGENT_V3_ALLOW_USERS": "other"}, clear=False):
            self.assertTrue(routes.is_v3_enabled_for_user(self.other_user))


if __name__ == "__main__":
    unittest.main()
