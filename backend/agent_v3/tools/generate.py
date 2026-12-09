"""Image generation tool for Agent v3: compile -> hard fact gate -> durable execution -> factual receipt."""
from __future__ import annotations

import asyncio
import contextlib
import logging
import time
import uuid
from typing import Any, Literal

from pydantic import BaseModel, Field
from pydantic_ai import Agent, ModelRetry, RunContext

from ...ai_image import save_user_refs, wants_gif_output
from ...ai_job_recovery import execute_image_job
from ...job_store import load_ai_image_job, save_ai_image_job, save_image_checkpoint
from .. import compiler, gates, receipts, store
from ..runtime import WorkspaceDeps
from ..state import ArtifactVersionRecord, ReferenceSpec

logger = logging.getLogger(__name__)

JOB_POLL_SECONDS = 1.5
JOB_MAX_WAIT_SECONDS = 300.0

_bg_workers: set[asyncio.Task] = set()


def _track_worker(task: asyncio.Task) -> None:
    _bg_workers.add(task)
    task.add_done_callback(_bg_workers.discard)


def _main():
    from ... import main
    return main


def _job_terminal(job: dict | None) -> bool:
    if not job:
        return True
    if job["status"] == "done":
        return True
    if job["status"] == "failed":
        recovery = (job.get("request_meta") or {}).get("recovery") or {}
        return not recovery.get("resuming")
    return False


class ImageTaskInput(BaseModel):
    prompt: str = Field(description="这张图的生图描述；可直接写 {{img_xxx}} 引用参考图，系统会自动编译正确编号")
    label: str = Field(default="", description="可选，展示名，例如'首屏主视觉'、'高版式 01'")
    references: list[ReferenceSpec] = Field(
        default_factory=list,
        description="只用于这一张的结构化参考图清单（ID + 明确职责）",
    )
    reference_image_ids: list[str] = Field(
        default_factory=list,
        description="可选简写：纯图片 ID 列表（多图分工复杂时优先用 references）",
    )
    repair_of: str | None = Field(
        default=None,
        description="返修已有图片时填写对应的 img_ ID（自动继承父版本要求并追加本轮修改）",
    )
    model: str | None = Field(default=None, description="可选，单张指定模型（如多模型对比时）")
    aspect_ratio: str | None = Field(default=None, description="可选，单张覆盖比例")
    resolution: str | None = Field(default=None, description="可选，单张覆盖分辨率")
    variant: Literal["flare", "sunburst"] | None = Field(default=None, description="可选，单张模式")
    no_character: bool = Field(default=False, description="本轮挂载了角色卡但这张图明确不要人物时设为 true")
    plan_step_id: str | None = Field(default=None, description="执行多步工作流计划时对应的步骤 ID")


async def execute_single_image_job(
    deps: WorkspaceDeps,
    *,
    call_id: str,
    task: compiler.CompiledImageTask,
    group_id: str | None,
    group_type: str | None,
    extra_meta: dict[str, Any] | None = None,
) -> receipts.DeliveryItemReceipt:
    """Persist and run one durable image generation job via ai_job_recovery."""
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
        await deps.bus.emit_trace("idempotency.skipped", {"key": idem_key, "index": task.index})
        existing_job_id = store.idempotency_job_id(idem_key, deps.session_id, deps.user_id)
        existing_job = load_ai_image_job(existing_job_id) if existing_job_id else None
        return receipts.DeliveryItemReceipt(
            index=task.index,
            label=task.label,
            status="duplicate_skipped",
            model=task.model,
            error="该图片任务已提交过，已跳过重复付费。",
            job_id=existing_job_id or None,
            **receipts.job_reference_details(existing_job),
        )

    uid = deps.user_id
    job_id = uuid.uuid4().hex
    meta: dict[str, Any] = {
        **(extra_meta or {}),
        "source": "agent3",
        "session_id": deps.session_id,
        "turn_id": deps.turn_id,
        "tool_call_id": call_id,
        "position": task.index,
        "label": task.label,
        "group_id": group_id,
        "group_type": group_type,
        "recovery": {"version": 1, "phase": "queued"},
        "execution_prompt": task.compiled_prompt,
        "chat_session_id": "",
        "variant": task.variant,
        "quality": "auto",
        "reference_storage_job_id": job_id,
        "reference_names": [name for _data, name in task.ref_bytes],
        "reference_image_ids": [
            task.ref_ids[i] if i < len(task.ref_ids) else None
            for i in range(len(task.ref_bytes))
        ],
        "reference_count": len(task.ref_bytes),
        "compiled_roles": task.compiled_roles,
        "isolated_action_reference_ids": task.isolated_ref_ids,
        "repair_of": task.repair_of,
        "root_id": task.root_id,
        "user_requirements": task.user_requirements,
        "plan_step_id": task.plan_step_id,
    }
    if task.model in gates.GPT_IMAGE_26_MODELS and not task.ref_bytes and wants_gif_output(task.compiled_prompt):
        meta["output_format"] = "gif"

    if task.ref_bytes:
        save_user_refs(uid, job_id, task.ref_bytes)

    save_ai_image_job(
        job_id=job_id,
        user_id=uid,
        status="processing",
        model=task.model,
        prompt=task.compiled_prompt,
        size=task.aspect_ratio,
        provider="auto",
        resolution=task.resolution,
        original_prompt=task.written_prompt,
        resolved_prompt=task.compiled_prompt,
        has_reference=bool(task.ref_bytes),
        reference_count=len(task.ref_bytes),
        request_meta=meta,
        created_at=time.time(),
    )
    store.complete_idempotency(idem_key, job_id=job_id, status="submitted")

    worker = asyncio.create_task(
        execute_image_job(
            _main()._execute_ai_image_background,
            job_id,
            initial={"refs": task.ref_bytes, "username": str(deps.user.get("username") or "")},
        )
    )
    _track_worker(worker)

    last_progress = -1
    waited = 0.0
    try:
        while True:
            if not worker.done():
                await asyncio.wait({worker}, timeout=JOB_POLL_SECONDS)
            else:
                await asyncio.sleep(JOB_POLL_SECONDS)
            job = load_ai_image_job(job_id)
            if _job_terminal(job):
                break
            waited += JOB_POLL_SECONDS
            if waited > JOB_MAX_WAIT_SECONDS:
                return receipts.DeliveryItemReceipt(
                    index=task.index,
                    label=task.label,
                    status="timeout",
                    model=task.model,
                    job_id=job_id,
                    error="生成超时，任务仍在后台处理，完成后会自动补回到会话里",
                    **receipts.job_reference_details(job),
                )
            progress = int((job or {}).get("progress") or 0)
            if progress != last_progress:
                last_progress = progress
                await deps.bus.emit_ui(
                    "tool.progress",
                    {"call_id": call_id, "index": task.index, "label": task.label, "progress": progress},
                )
    except asyncio.CancelledError:
        worker.cancel()
        with contextlib.suppress(BaseException):
            await worker
        if deps.turn_id in deps.user_cancelled:
            job = load_ai_image_job(job_id)
            if job and job["status"] != "done":
                job_meta = job["request_meta"]
                job_meta.setdefault("recovery", {}).update(phase="cancelled", resuming=False, message="用户已停止")
                save_image_checkpoint(
                    job_id,
                    job_meta,
                    provider=str(job.get("provider") or "auto"),
                    task_id=str(job.get("task_id") or ""),
                    error="用户已停止",
                    status="failed",
                )
        raise

    if not job or job["status"] != "done":
        err_msg = str((job or {}).get("error") or "生成失败")[:200]
        store.complete_idempotency(idem_key, job_id=job_id, status="failed")
        return receipts.DeliveryItemReceipt(
            index=task.index,
            label=task.label,
            status="failed",
            model=task.model,
            job_id=job_id,
            error=err_msg,
            **receipts.job_reference_details(job),
        )

    registered = receipts.create_job_artifact(job)
    if registered:
        artifact, event = registered
        await deps.bus.publish_persisted_ui(event)
    else:
        artifact = store.find_job_artifact(job_id)

    art_id = artifact["id"] if artifact else ""
    art_url = artifact["url"] if artifact else ""
    store.complete_idempotency(idem_key, job_id=job_id, artifact_id=art_id, status="done")

    if art_id:
        deps.workspace.record_version(
            ArtifactVersionRecord(
                artifact_id=art_id,
                root_id=task.root_id or art_id,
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
                    step.artifact_id = art_id
                    break
        # Checkpoint workspace after each completed image so restart/reconnect never loses step progress
        store.save_session_state(deps.session_id, workspace_json=deps.workspace.to_json())

    return receipts.DeliveryItemReceipt(
        index=task.index,
        label=task.label,
        status="done",
        artifact_id=art_id,
        url=art_url,
        model=task.model,
        job_id=job_id,
        **receipts.job_reference_details(job),
    )


def register(agent: Agent[WorkspaceDeps, object]) -> None:
    @agent.tool
    async def generate_image(
        ctx: RunContext[WorkspaceDeps],
        images: list[ImageTaskInput],
        aspect_ratio: str = "auto",
        resolution: str = "1K",
        model: str | None = None,
        variant: Literal["flare", "sunburst"] = "flare",
        references: list[ReferenceSpec] | None = None,
        reference_image_ids: list[str] | None = None,
        group_type: Literal["set", "variant"] | None = None,
    ) -> dict[str, Any]:
        """生成图片（文生图、多参考图生图、套图或局部返修）。

        - `images` 中每一项生成一张图，各自可带独立 `references` / `prompt` / `model`。
        - `model` 可选值：`gpt-image-2.6`、`gpt-image-2.5`、`gpt-image-2`、`nano-banana-pro`（香蕉 Pro）、`nano-banana-3`（香蕉 3）、`nano-banana-2.1`、`seedream-5-5`（即梦）；留空自动按默认模型策略选择。
        - `aspect_ratio`：常规支持 `auto/1:1/3:4/4:3/2:3/3:2/9:16/16:9/4:5/5:4`；`2:1/1:2/21:9` 仅 `seedream-5-5` 支持。
        - `resolution`：常规支持 `1K/2K/4K`；`nano-banana-3` 额外支持 `8K`；`seedream-5-5` 支持 `1K/1.5K/2K`（不支持 `4K`）。
        - 顶层 `references` 共用到每张；各张的 `references` 追加在共用图之后，绝不覆盖共用图。按 ID 去重，保留首次角色、合并备注和隔离标记。只想部分图片使用某图时，将它放入那些图片各自的 `references`。
        - 只需提供稳定图片 ID（img_xxx）和明确 `role`，系统自动编译顺序、编号和动作图隔离。
        - 回执 `reference_image_ids` / `reference_count` 是编译后执行输入的顺序和张数；`isolated_reference_image_ids` 表示源图实际以动作隔离版本发送。null 表示来源未知；失败或待完成回执不证明上游已受理。回答用了哪些图时以回执为准，不以调用入参推测。
        """
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"gen_{uuid.uuid4().hex[:10]}"

        # Merge shared references + plain reference_image_ids
        shared_refs = list(references or [])
        for rid in reference_image_ids or []:
            if not any(r.artifact_id == rid for r in shared_refs):
                shared_refs.append(ReferenceSpec(artifact_id=str(rid), role="other"))

        # Validate active workflow step dependencies if plan_step_id is used
        wf = deps.workspace.active_workflow
        if wf:
            steps_by_id = {s.id: s for s in wf.steps}
            for item in images:
                if item.plan_step_id:
                    step = steps_by_id.get(item.plan_step_id)
                    if not step:
                        raise ModelRetry(f"plan_step_id={item.plan_step_id} 不在当前计划中，请检查步骤 ID。")
                    if step.status in {"done", "confirmed"} and not item.repair_of:
                        raise ModelRetry(f"步骤 {step.label} 已生成（{step.artifact_id}），请勿重复提交。")
                    for dep_id in step.depends_on:
                        dep = steps_by_id.get(dep_id)
                        if not dep or not dep.artifact_id:
                            raise ModelRetry(f"前置步骤 {dep_id} 尚未生成，请先完成前置步骤。")

        # 1. Deterministic compilation (ownership, dedup, character cards, pose isolation, numbering)
        try:
            compiled = await compiler.compile_image_tasks(
                user_id=deps.user_id,
                session_id=deps.session_id,
                turn_id=deps.turn_id,
                user_turn_text=deps.user_turn_text,
                workspace=deps.workspace,
                raw_items=[item.model_dump() for item in images],
                shared_references=shared_refs,
                batch_model=model,
                batch_aspect_ratio=aspect_ratio,
                batch_resolution=resolution,
                batch_variant=variant,
                turn_characters=deps.turn_characters,
                pose_cache=deps.pose_cache,
            )
        except compiler.CompileError as exc:
            await deps.bus.emit_trace("generate.compile_rejected", {"call_id": call_id, "error": exc.message})
            if exc.capability_issue:
                # Surface capability limits cleanly as tool result so model explains to user & offers alternatives
                return {"submitted": False, "capability_error": exc.message}
            raise ModelRetry(exc.message) from exc

        # 2. Daily quota hard gate
        quota_err = gates.check_image_quota(
            deps.user,
            items=[
                {
                    "model": c.model,
                    "resolution": c.resolution,
                    "aspect_ratio": c.aspect_ratio,
                    "variant": c.variant,
                    "ref_ids": c.ref_ids,
                    "prompt": c.compiled_prompt,
                }
                for c in compiled
            ],
        )
        if quota_err:
            await deps.bus.emit_trace("generate.quota_blocked", {"call_id": call_id, "error": quota_err})
            return {"submitted": False, "error": quota_err, "code": "quota_exceeded"}

        # 3. Emit clean UI start event + rich trace record
        await deps.bus.emit_trace(
            "generate.compiled",
            {
                "call_id": call_id,
                "items": [
                    {
                        "index": c.index,
                        "label": c.label,
                        "model": c.model,
                        "aspect_ratio": c.aspect_ratio,
                        "resolution": c.resolution,
                        "ref_ids": c.ref_ids,
                        "compiled_roles": c.compiled_roles,
                        "isolated_ref_ids": c.isolated_ref_ids,
                        "repair_of": c.repair_of,
                        "compiled_prompt": c.compiled_prompt,
                    }
                    for c in compiled
                ],
            },
        )
        await deps.bus.emit_ui(
            "tool.started",
            {
                "call_id": call_id,
                "tool": "generate_image",
                "args": {
                    "aspect_ratio": aspect_ratio,
                    "group_type": group_type,
                    "images": [{"label": c.label} for c in compiled],
                },
            },
        )

        started = time.monotonic()
        group_id = ("grp_" + uuid.uuid4().hex[:8]) if group_type else None
        item_receipts = await asyncio.gather(
            *[
                execute_single_image_job(
                    deps,
                    call_id=call_id,
                    task=c,
                    group_id=group_id,
                    group_type=group_type,
                )
                for c in compiled
            ]
        )

        receipt = receipts.DeliveryReceipt(
            group_id=group_id,
            group_type=group_type,
            total_requested=len(compiled),
            succeeded=[r for r in item_receipts if r.status == "done"],
            failed=[r for r in item_receipts if r.status == "failed"],
            pending=[r for r in item_receipts if r.status in {"timeout", "duplicate_skipped"}],
        )

        if receipt.succeeded:
            deps.workspace.last_batch_ids = [r.artifact_id for r in receipt.succeeded if r.artifact_id]
            store.save_session_state(deps.session_id, workspace_json=deps.workspace.to_json())

        result_payload = receipt.to_tool_return()
        ok = bool(receipt.succeeded or receipt.pending)
        await deps.bus.emit_ui(
            "tool.finished",
            {
                "call_id": call_id,
                "tool": "generate_image",
                "ok": ok,
                "result": result_payload,
                "duration_ms": int((time.monotonic() - started) * 1000),
            },
        )
        return result_payload
