"""Reference payload contracts; all storage is temporary and providers are mocked."""
from __future__ import annotations

import io
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import httpx
from PIL import Image

from backend import ai_image, ai_job_recovery, job_store, main
from backend.agent_v3 import compiler, gates, receipts, service, store
from backend.agent_v3.events import EventBus
from backend.agent_v3.runtime import WorkspaceDeps
from backend.agent_v3.state import ArtifactVersionRecord, ReferenceSpec, SessionWorkspace, render_workspace_context
from backend.agent_v3.tools import generate
from backend.config import settings


class ReferenceDeliveryTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        for target, attr, value in [
            (job_store, "_DB_PATH", self.root / "jobs.db"),
            (settings, "output_path", self.root / "output"),
            (settings, "user_memory_path", self.root / "memories"),
            (ai_image, "_OUTPUT_DIR", self.root / "output" / "ai-images"),
        ]:
            p = patch.object(target, attr, value)
            p.start()
            self.addCleanup(p.stop)
        job_store.init_db()
        store.init_tables()
        self.user = {"id": "reference-test", "username": "reference-test", "role": "admin"}
        self.session = store.create_session(self.user["id"], title="isolated reference regression")
        self.deps = WorkspaceDeps(
            user=self.user, session_id=self.session["id"], turn_id="reference-turn",
            user_turn_text="Create a lookbook", workspace=SessionWorkspace(),
            bus=EventBus(self.session["id"], "reference-turn"),
        )
        self.artifacts = [self.upload(i) for i in range(11)]
        self.shared = [ReferenceSpec(artifact_id=a["id"], role="identity" if i == 0 else "product")
                       for i, a in enumerate(self.artifacts[:5])]

    def upload(self, i):
        buf = io.BytesIO()
        Image.new("RGB", (16, 16), (i * 20, 20, 30)).save(buf, "PNG")
        return service.save_upload(self.user, self.session["id"], buf.getvalue(), f"ref_{i}.png")

    async def compile(self, items, shared=None, **kwargs):
        return await compiler.compile_image_tasks(
            user_id=self.user["id"], session_id=self.session["id"], turn_id=self.deps.turn_id,
            user_turn_text=self.deps.user_turn_text, workspace=self.deps.workspace,
            raw_items=items, shared_references=self.shared if shared is None else shared,
            batch_model="gpt-image-2.6", batch_aspect_ratio="auto", batch_resolution="1K",
            batch_variant="flare", turn_characters=kwargs.pop("turn_characters", []), **kwargs,
        )

    def item(self, i=5, **kwargs):
        return {"prompt": "Use {{%s}}" % self.artifacts[i]["id"],
                "references": [{"artifact_id": self.artifacts[i]["id"], "role": "pose"}], **kwargs}

    async def test_five_shared_plus_one_pose_are_six_ordered_references(self):
        task, = await self.compile([self.item()])
        self.assertEqual(task.ref_ids, [a["id"] for a in self.artifacts[:6]])
        self.assertEqual(len(task.ref_bytes), 6)
        self.assertEqual([r["role"] for r in task.compiled_roles],
                         ["identity", "product", "product", "product", "product", "pose"])
        self.assertIn("参考图6", task.compiled_prompt)

    async def test_additive_boundaries_duplicates_roles_and_no_cross_item_leak(self):
        for shared, item_refs, expected in [
            (self.shared, [], self.artifacts[:5]),
            ([], self.item()["references"], self.artifacts[5:6]),
            ([], [], []),
        ]:
            with self.subTest(count=len(expected)):
                task, = await self.compile([{"prompt": "poster", "references": item_refs}], shared=shared)
                self.assertEqual(task.ref_ids, [a["id"] for a in expected])

        duplicate = ReferenceSpec(artifact_id=self.artifacts[0]["id"], role="style", note="item note", isolate_pose=True)
        shared = [self.shared[0].model_copy(update={"note": "shared note"}), *self.shared[1:]]
        with patch.object(compiler, "isolate_action", side_effect=lambda data: data):
            first, second = await self.compile([
                self.item(references=[duplicate, *self.item()["references"]]), self.item(6),
            ], shared=shared)
        self.assertEqual(first.ref_ids, [a["id"] for a in self.artifacts[:6]])
        self.assertEqual(second.ref_ids, [a["id"] for a in self.artifacts[:5]] + [self.artifacts[6]["id"]])
        self.assertEqual(first.compiled_roles[0]["role"], "identity")  # existing first-role rule
        self.assertIn("shared note", first.compiled_roles[0]["note"])
        self.assertIn("item note", first.compiled_roles[0]["note"])
        self.assertEqual(len(shared), 5)  # no mutation of common input

    async def test_character_and_repair_inputs_are_included_before_limit_validation(self):
        base = self.artifacts[7]["id"]
        self.deps.workspace.record_version(ArtifactVersionRecord(
            artifact_id=base, root_id=base, user_requirements=["preserve garment"],
        ))
        before = self.deps.workspace.to_json()
        task, = await self.compile([self.item(repair_of=base)], turn_characters=[{"artifact_ids": [self.artifacts[8]["id"]]}])
        self.assertEqual(task.ref_ids, [base] + [a["id"] for a in self.artifacts[:6]] + [self.artifacts[8]["id"]])
        self.assertEqual(task.user_requirements, ["preserve garment", "Create a lookbook"])
        self.assertEqual(self.deps.workspace.to_json(), before)
        with self.assertRaises(compiler.CompileError) as raised:
            await self.compile([self.item(repair_of=base)], shared=[
                ReferenceSpec(artifact_id=a["id"]) for a in self.artifacts[:7]
            ], turn_characters=[{"artifact_ids": [a["id"] for a in self.artifacts[8:11]]}])
        self.assertTrue(raised.exception.capability_issue)

    async def test_cached_pose_isolation_reports_changed_bytes_only(self):
        pose = self.item()["references"][0]
        pose["isolate_pose"] = True
        for isolate in [lambda data: b"isolated png", lambda data: data, RuntimeError("unavailable")]:
            with self.subTest(isolate=isolate), patch.object(compiler, "isolate_action", side_effect=isolate):
                tasks = await self.compile([self.item(references=[pose]), self.item(references=[pose])], pose_cache={})
                expected = [] if isinstance(isolate, Exception) else None
                for task in tasks:
                    changed = task.ref_bytes[-1][0] == b"isolated png"
                    self.assertEqual(task.isolated_ref_ids, [self.artifacts[5]["id"]] if changed else [])
                    if expected == []:
                        self.assertFalse(changed)

    def tool(self):
        registered = {}
        def register(fn):
            registered[fn.__name__] = fn
            return fn
        generate.register(SimpleNamespace(tool=register))
        return registered["generate_image"]

    async def test_tool_limit_after_merge_rejects_before_any_job_or_provider(self):
        with patch.object(generate, "execute_single_image_job", AsyncMock()) as execute:
            result = await self.tool()(
                SimpleNamespace(deps=self.deps, tool_call_id="too-many"),
                images=[generate.ImageTaskInput(**self.item(9))],
                references=[ReferenceSpec(artifact_id=a["id"]) for a in self.artifacts[:9]],
            )
        self.assertFalse(result["submitted"])
        self.assertIn("10", result["capability_error"])
        execute.assert_not_awaited()
        with job_store._connect() as conn:
            self.assertEqual(conn.execute("SELECT count(*) FROM ai_image_jobs").fetchone()[0], 0)

    def provider_patches(self, submitted):
        # Exercise the actual multipart HTTP submission, intercepting every
        # httpx client. No production account, credentials, output or paid POST.
        real_client = httpx.AsyncClient
        def handle(request):
            self.assertEqual(request.url.host, "provider.test")
            self.assertEqual(request.url.path, "/v1/images/edits")
            submitted.append(request)
            return httpx.Response(200, json={"data": [{"b64_json": "simulated"}]})
        output = self.root / "result.png"
        output.write_bytes(Path(self.artifacts[0]["path"]).read_bytes())
        return [
            patch.object(ai_image.httpx, "AsyncClient", side_effect=lambda **kw: real_client(transport=httpx.MockTransport(handle))),
            patch.object(settings, "cliproxy_base_url", "https://provider.test"),
            patch.object(settings, "cliproxy_api_key", "simulated-test-key"),
            patch.object(settings, "cliproxy_proxy_url", ""),
            patch.object(ai_image, "get_smart_route_candidates", return_value=["sub2api"]),
            patch("backend.usage_quota.is_user_quota_exceeded", return_value=False),
            patch.object(gates, "check_image_quota", return_value=None),
            patch.object(ai_image, "record_provider_success"),
            patch.object(ai_image, "_save_cliproxy_response_image", AsyncMock(return_value=("/ai-images/simulated.png", {}))),
            patch.object(main, "generate_inspiration_thumb", return_value=("/preview.png", 16, 16)),
            patch.object(main, "_resolve_public_asset_path", return_value=output),
            patch.object(generate, "JOB_POLL_SECONDS", 0.001),
        ]

    async def test_generate_and_outfit_jobs_keep_source_through_admin_consumers(self):
        from contextlib import ExitStack
        from backend.agent_v3.tools import image_ops

        registered = {}
        def register(fn):
            registered[fn.__name__] = fn
            return fn
        image_ops.register(SimpleNamespace(tool=register))
        submitted = []
        with ExitStack() as stack:
            for p in self.provider_patches(submitted):
                stack.enter_context(p)
            # Contract tests may import image_ops while generate's executor is
            # mocked; explicitly bind the real executor for this integration.
            stack.enter_context(patch.object(image_ops, "execute_single_image_job", generate.execute_single_image_job))
            stack.enter_context(patch.object(image_ops, "check_user_quota"))
            generated = await self.tool()(
                SimpleNamespace(deps=self.deps, tool_call_id="generate-source"),
                images=[generate.ImageTaskInput(**self.item())],
            )
            dressed = await registered["outfit_change"](
                SimpleNamespace(deps=self.deps, tool_call_id="outfit-source"),
                person_image_id=self.artifacts[0]["id"], garment_image_ids=[self.artifacts[1]["id"]],
            )
        self.assertEqual(generated["succeeded_count"], 1)
        self.assertEqual(len(dressed["images"]), 1)
        self.assertEqual(len(submitted), 2)
        tasks, total = job_store.load_admin_tasks(source="agent", user_id=self.user["id"])
        self.assertEqual(total, 2)
        self.assertTrue(all(t["source"] == "agent" for t in tasks))
        self.assertEqual(job_store.load_admin_tasks(source="normal", user_id=self.user["id"])[1], 0)
        for task in tasks:
            job = job_store.load_ai_image_job(task["id"])
            self.assertEqual(job["request_meta"]["source"], "agent3")
            self.assertEqual(job["provider"], "sub2api")
            self.assertEqual(job_store.load_admin_task_detail("ai_image", task["id"])["request"]["source"], "agent3")
        overview = job_store.load_admin_overview(24)
        self.assertEqual((overview["summary"]["total"], overview["agent"]["images_done"]), (2, 2))

    async def test_real_tool_to_http_payload_trace_receipt_and_recovery_agree(self):
        from contextlib import ExitStack
        from email.parser import BytesParser
        submitted = []
        items = [self.item(5), self.item(6)]
        for i, item in enumerate(items):
            item["references"][0]["isolate_pose"] = True
            item["prompt"] = f"task-{i} " + item["prompt"]
        isolate = lambda data: b"simulated-isolation:" + data
        with ExitStack() as stack:
            for p in self.provider_patches(submitted):
                stack.enter_context(p)
            stack.enter_context(patch.object(compiler, "isolate_action", side_effect=isolate))
            result = await self.tool()(
                SimpleNamespace(deps=self.deps, tool_call_id="batch"),
                images=[generate.ImageTaskInput(**item) for item in items], references=self.shared,
            )
            self.assertEqual(result["succeeded_count"], 2)
            self.assertEqual(len(submitted), 2)
            for request in submitted:
                message = BytesParser().parsebytes(
                    b"Content-Type: " + request.headers["content-type"].encode() + b"\r\nMIME-Version: 1.0\r\n\r\n" + request.content)
                prompt = next(p.get_payload(decode=True).decode() for p in message.walk()
                              if p.get_param("name", header="content-disposition") == "prompt")
                index = int(prompt.split()[0].removeprefix("task-"))
                image = result["images"][index]
                sent = [p.get_payload(decode=True) for p in message.walk() if p.get_filename()]
                isolated = isolate(Path(self.artifacts[5 + index]["path"]).read_bytes())
                expected_bytes = [Path(a["path"]).read_bytes() for a in self.artifacts[:5]] + [isolated]
                self.assertEqual(sent, expected_bytes)
                expected_ids = [a["id"] for a in self.artifacts[:5]] + [self.artifacts[5 + image["index"]]["id"]]
                self.assertEqual(image["reference_image_ids"], expected_ids)
                self.assertEqual(image["reference_count"], 6)
                self.assertEqual(image["isolated_reference_image_ids"], expected_ids[-1:])
                art = store.get_artifact(image["id"], self.user["id"])
                job = job_store.load_ai_image_job(art["meta"]["job_id"])
                self.assertEqual(job["reference_count"], 6)
                self.assertEqual(job["request_meta"]["reference_image_ids"], expected_ids)
                cached = ai_image.load_user_refs(self.user["id"], job["id"])
                self.assertEqual([data for data, _ in cached], expected_bytes)
                self.assertEqual(receipts.job_reference_details(job), {k: image[k] for k in (
                    "reference_image_ids", "reference_count", "isolated_reference_image_ids")})
                # Simulate restart delivery into a separate job result. No provider resubmission.
                recovered_job = {**job, "id": "recovered-" + job["id"]}
                recovered_art, event = receipts.create_job_artifact(recovered_job, recovered=True)
                for key in ("reference_image_ids", "reference_count", "isolated_reference_image_ids"):
                    self.assertEqual(event["payload"]["artifact"][key], image[key])
                    self.assertEqual(recovered_art["meta"][key], image[key])
                self.assertIsNone(receipts.create_job_artifact(recovered_job, recovered=True))
            trace = [e for e in store.list_events(self.session["id"], channel="trace") if e["type"] == "generate.compiled"]
            for task, image in zip(trace[0]["payload"]["items"], result["images"]):
                self.assertEqual(task["ref_ids"], image["reference_image_ids"])
                self.assertEqual(task["isolated_ref_ids"], image["isolated_reference_image_ids"])
            # The provider mock cannot be called again by duplicate execution.
            duplicate = await self.tool()(
                SimpleNamespace(deps=self.deps, tool_call_id="batch"),
                images=[generate.ImageTaskInput(**item) for item in items], references=self.shared,
            )
            self.assertEqual(duplicate["pending_count"], 2)
            self.assertEqual(duplicate["pending"][0]["reference_count"], 6)
            self.assertEqual(duplicate["pending"][0]["reference_image_ids"], result["images"][0]["reference_image_ids"])
            self.assertEqual(len(submitted), 2)
        context = render_workspace_context(self.deps.workspace, store.list_artifacts(self.session["id"]),
                                           resolved_default_model="gpt-image-2.6", forbidden_models=set())
        self.assertIn("6 张", context)
        self.assertIn(self.artifacts[5]["id"], context)
        self.assertNotIn(str(self.root), json.dumps(result))

    async def test_queued_cache_recovery_and_accepted_polling_keep_original_provenance(self):
        from contextlib import ExitStack
        task, = await self.compile([self.item()])
        meta = {
            "source": "agent3", "session_id": self.session["id"], "turn_id": self.deps.turn_id,
            "tool_call_id": "queued", "execution_prompt": task.compiled_prompt,
            "reference_image_ids": task.ref_ids, "compiled_roles": task.compiled_roles,
            "isolated_action_reference_ids": [], "reference_names": [name for _, name in task.ref_bytes],
            "recovery": {"version": 1, "phase": "queued"},
        }
        ai_image.save_user_refs(self.user["id"], "queued", task.ref_bytes)
        job_store.save_ai_image_job(
            job_id="queued", user_id=self.user["id"], status="processing", model=task.model,
            prompt=task.compiled_prompt, size="auto", resolution="1K", provider="auto",
            has_reference=True, reference_count=6, request_meta=meta,
        )
        submitted = []
        with ExitStack() as stack:
            for p in self.provider_patches(submitted):
                stack.enter_context(p)
            await ai_job_recovery.execute_image_job(main._execute_ai_image_background, "queued")
            self.assertEqual(len(submitted), 1)
            job = job_store.load_ai_image_job("queued")
            self.assertEqual(job["status"], "done")
            details = receipts.job_reference_details(job)
            self.assertEqual(details["reference_image_ids"], task.ref_ids)
            # Accepted async job is polled, no original reference files needed.
            job_store.save_image_checkpoint("queued", {**job["request_meta"], "recovery": {
                "version": 1, "phase": "accepted", "provider": "apimart", "task_id": "simulated-task",
            }}, provider="apimart", task_id="simulated-task", status="processing")
            with patch.object(main, "resume_image_async", AsyncMock(return_value={
                "url": "/ai-images/simulated.png", "provider": "apimart", "task_id": "simulated-task",
            })) as resume, patch.object(ai_job_recovery, "load_user_refs", side_effect=AssertionError("must poll only")):
                await ai_job_recovery.execute_image_job(main._execute_ai_image_background, "queued")
            resume.assert_awaited_once()
            self.assertEqual(len(submitted), 1)
            recovered = job_store.load_ai_image_job("queued")
            self.assertEqual(receipts.job_reference_details(recovered), details)
            art, event = receipts.create_job_artifact(recovered, recovered=True)
            self.assertEqual(event["payload"]["artifact"]["reference_image_ids"], task.ref_ids)

    async def test_failure_timeout_and_unclaimed_duplicate_do_not_invent_inputs(self):
        task, = await self.compile([self.item()])
        async def fail(worker, job_id, initial):
            job = job_store.load_ai_image_job(job_id)
            job_store.save_image_checkpoint(job_id, job["request_meta"], provider="sub2api", task_id="",
                                            status="failed", error="simulated provider rejection")
        with patch.object(generate, "execute_image_job", fail), patch.object(generate, "JOB_POLL_SECONDS", 0.001):
            failed = await generate.execute_single_image_job(self.deps, call_id="failed", task=task, group_id=None, group_type=None)
        self.assertEqual(failed.status, "failed")
        self.assertEqual(failed.reference_image_ids, task.ref_ids)

        # Keep a queued worker alive only until timeout, then cancel it before
        # temporary storage cleanup. It never reaches a provider.
        import asyncio
        async def wait(worker, job_id, initial):
            await asyncio.Event().wait()
        before = set(generate._bg_workers)
        with patch.object(generate, "execute_image_job", wait), patch.object(generate, "JOB_POLL_SECONDS", 0.001), patch.object(generate, "JOB_MAX_WAIT_SECONDS", 0):
            pending = await generate.execute_single_image_job(self.deps, call_id="pending", task=task, group_id=None, group_type=None)
        workers = set(generate._bg_workers) - before
        for worker in workers:
            worker.cancel()
        await asyncio.gather(*workers, return_exceptions=True)
        self.assertEqual(pending.status, "timeout")
        self.assertEqual(pending.reference_image_ids, task.ref_ids)
        self.assertEqual(pending.reference_count, 6)
        with patch.object(gates, "claim_action_idempotency", return_value=False):
            unknown = await generate.execute_single_image_job(self.deps, call_id="unrecorded", task=task, group_id=None, group_type=None)
        self.assertEqual(unknown.status, "duplicate_skipped")
        self.assertIsNone(unknown.reference_count)
        self.assertIsNone(unknown.reference_image_ids)

    async def test_receipt_contract_unknown_legacy_and_unidentified_library_slots(self):
        details = receipts.job_reference_details({"reference_count": 1, "request_meta": {}})
        self.assertIsNone(details["reference_image_ids"])
        self.assertIsNone(details["isolated_reference_image_ids"])
        r = receipts.DeliveryItemReceipt(index=0, status="done", **details)
        payload = receipts.DeliveryReceipt(succeeded=[r], failed=[r], pending=[r]).to_tool_return()
        for section in ["images", "failed", "pending"]:
            self.assertEqual(payload[section][0]["reference_count"], 1)
            self.assertIsNone(payload[section][0]["reference_image_ids"])
        self.assertEqual(receipts.job_reference_details({"reference_count": 2, "request_meta": {
            "reference_image_ids": ["img_person", None], "isolated_action_reference_ids": [],
        }})["reference_image_ids"], ["img_person", None])

    async def test_model_followup_receives_actual_payload_ids_and_count(self):
        from contextlib import ExitStack
        from pydantic_ai.messages import ModelResponse, TextPart, ToolCallPart, ToolReturnPart
        from pydantic_ai.models.function import FunctionModel
        from backend.agent_v3 import runtime

        expected_ids = [a["id"] for a in self.artifacts[:6]]
        def model(messages, info):
            returns = [p for m in messages for p in m.parts if isinstance(p, ToolReturnPart)]
            if not returns:
                return ModelResponse(parts=[ToolCallPart("generate_image", {
                    "references": [self.shared[0].model_dump()],
                    "reference_image_ids": [a["id"] for a in self.artifacts[1:5]],
                    "images": [self.item(reference_image_ids=[self.artifacts[5]["id"]])],
                }, tool_call_id="model-call")])
            image = returns[-1].content["images"][0]
            self.assertEqual(image["reference_image_ids"], expected_ids)
            self.assertEqual(image["reference_count"], 6)
            self.assertEqual(image["isolated_reference_image_ids"], [])
            # OpenAI adapter preserves these facts for the next model invocation.
            wire = runtime._messages_to_openai(messages)
            payload = json.loads(next(m["content"] for m in wire if m["role"] == "tool"))
            self.assertEqual(payload["images"][0]["reference_image_ids"], expected_ids)
            return ModelResponse(parts=[TextPart("实际使用了 6 张参考图。")])
        submitted = []
        with ExitStack() as stack:
            for p in self.provider_patches(submitted):
                stack.enter_context(p)
            result = await runtime.create_agent(FunctionModel(function=model)).run("生成后核对参考图", deps=self.deps)
        self.assertEqual(result.output, "实际使用了 6 张参考图。")
        self.assertEqual(len(submitted), 1)

