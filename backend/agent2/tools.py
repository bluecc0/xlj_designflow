"""工具层：平台能力包装成 Agent 可调用的工具（方案第 5 节、D13）。

工具直接调用现有业务模块，不走 HTTP；需要 main.py 内部函数的地方延迟导入，
避免循环依赖。返回给模型的结果保持精简：只给产物 ID、标签和地址。
"""
from __future__ import annotations

import asyncio
import contextlib
import copy
import io
import json
import logging
import re
import time
import uuid
from pathlib import Path, PurePosixPath
from typing import Sequence
from urllib.parse import quote

from ..agent_skill_loader import SKILL_CONTEXT_MAX_CHARS, build_skill_context, load_agent_skill, load_reference_text
from ..ai_image import GPT_IMAGE_26_MODELS, _safe_user_id, compress_image_to_data_url, save_user_refs, wants_gif_output
from ..ai_job_recovery import execute_image_job
from ..character_cards import build_character_prompt
from ..config import settings
from ..seedream import SEEDREAM_MODEL, upgrade_seedream_model
from ..skill_whitelist import (
    INPUT_FILE_PLACEHOLDER,
    OUTPUT_FILE_PLACEHOLDER,
    allowed_scripts,
    image_output_scripts,
    self_check_repairs,
    whitelist_entry,
)
from ..skill_whitelist import run_skill_script as _run_skill_script
from ..job_store import load_ai_image_job, save_ai_image_job, save_image_checkpoint
from ..model_routing import routed_chat_completion
from .. import user_profile
from ..user_skill_store import IMAGE_SUFFIXES
from . import memory, store
from .engine import Tool, ToolContext, user_cancelled
from .image_constraints import (
    explicit_models,
    memory_model_preferences,
    numbered_references,
    turn_inputs,
    reference_order_error,
    bind_upload_numbers,
)
from .reference_preflight import check_reference_roles
from .submission_preflight import check_submission
from .image_constraints import explicit_output_parameters, requested_image_count
from .reference_isolation import action_only, isolate_action, excludes_action_scene
from .execution_state import conversation_requirements, scoped_requirements
from . import skill_plan
from . import repair_policy
from .skill_workflow import active_context

DEFAULT_IMAGE_MODEL = "gpt-image-2.6"
IMAGE_MODELS = ["gpt-image-2.6", "gpt-image-2.5", "gpt-image-2", "nano-banana-pro", "nano-banana-3",
                "nano-banana-2.1", SEEDREAM_MODEL]


def resolve_default_image_model(user_id: str) -> str | None:
    """解析 Agent 默认生图模型：用户记忆偏好 > 个人中心默认模型（未被记忆禁用） > 平台默认模型（未被记忆禁用）。
    若候选默认模型均已被用户记忆禁用，返回 None，避免绕过禁用规则。
    """
    uid = str(user_id or "")
    entries = memory.list_memories(uid) if uid else []
    mem_model, forbidden = memory_model_preferences(entries)
    if mem_model:
        resolved_mem = upgrade_seedream_model(mem_model)
        if resolved_mem in IMAGE_MODELS and resolved_mem not in forbidden:
            return resolved_mem
    pref_model = ""
    if uid:
        try:
            pref_model = str(user_profile.load_preferences(uid).get("default_model") or "")
        except Exception:
            pref_model = ""
    if pref_model:
        resolved_pref = upgrade_seedream_model(pref_model)
        if resolved_pref in IMAGE_MODELS and resolved_pref not in forbidden:
            return resolved_pref
    if DEFAULT_IMAGE_MODEL not in forbidden:
        return DEFAULT_IMAGE_MODEL
    return None
RESOLUTIONS = ["1K", "1.5K", "2K", "4K", "8K"]
ASPECT_RATIOS = ["auto", "1:1", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "2:3", "3:2", "2:1", "1:2", "21:9"]
MAX_IMAGES_PER_CALL = 6
MAX_REFERENCES_PER_IMAGE = 9
JOB_POLL_SECONDS = 1.5
JOB_MAX_WAIT_SECONDS = 15 * 60

logger = logging.getLogger(__name__)

_BACKGROUND_WORKERS: set[asyncio.Task] = set()


def _track_background_worker(task: asyncio.Task) -> None:
    """保持后台任务引用，避免前台超时返回后任务被 GC 或未消费异常。"""
    _BACKGROUND_WORKERS.add(task)

    def _done(t: asyncio.Task) -> None:
        _BACKGROUND_WORKERS.discard(t)
        if not t.cancelled():
            exc = t.exception()
            if exc is not None:
                logger.exception("[agent2] background image worker failed", exc_info=exc)

    task.add_done_callback(_done)


def _main():
    from .. import main  # 延迟导入：main 在启动时才会 import 本模块
    return main


def _artifact_bytes(ctx: ToolContext, artifact_id: str) -> tuple[bytes, str]:
    artifact = store.get_artifact(str(artifact_id or "").strip(), ctx.user["id"])
    if not artifact:
        raise ValueError(f"找不到图片 {artifact_id}，请使用对话里出现过的图片 ID")
    path = Path(artifact["path"])
    if not path.is_file():
        raise ValueError(f"图片 {artifact_id} 的文件已不存在")
    return path.read_bytes(), path.name


# ── generate_image ────────────────────────────────────────────────────────────

# 结果是文件（只给下载、不进画布）的处理任务
FILE_OPERATIONS = {"vectorize", "layer_extract"}


def create_job_artifact(job: dict, recovered: bool = False) -> tuple[dict, dict] | None:
    """把完成的 Agent 任务（生图、抠图、放大、扩图、转矢量、拆 PSD 等）登记为会话产物，
    并在同一事务里写入 artifact.created 事件；同一任务只登记一次（实时完成、重启恢复、补交付扫描共用），
    已登记过返回 None。"""
    meta = job.get("request_meta") or {}
    url = str(job.get("image_url") or "")
    if job.get("status") != "done" or not url or meta.get("source") != "agent2":
        return None
    local = str(_main()._resolve_public_asset_path(url) or "")
    operation = str(meta.get("operation") or "")
    extra: dict = {"prompt": job.get("prompt"), "provider": job.get("provider"), "operation": operation}
    if operation in ("", "outfit-change"):  # 生图记下实际请求的模型，卡片据此显示，不依赖模型写的 label
        extra["model"] = job.get("model")
    if meta.get("reference_image_ids"):
        extra["reference_image_ids"] = meta["reference_image_ids"]
        extra["reference_roles"] = meta.get("reference_roles") or {}
    for key in ("submission_contract", "repair_of", "root_id", "workflow_id", "plan_step_id"):
        if meta.get(key):
            extra[key] = meta[key]
    if operation == "layer_extract":
        try:
            extra["layer_count"] = len(json.loads(job.get("prompt_trace") or "{}").get("layers") or [])
        except (ValueError, AttributeError):
            pass
    if recovered:
        extra.update(recovered=True, announced=False)
    return store.register_job_artifact(
        job["id"], meta.get("turn_id") or "", lambda artifact: _artifact_event(artifact, recovered),
        kind="file" if operation in FILE_OPERATIONS else "image",
        session_id=meta["session_id"], user_id=job["user_id"], url=url, path=local,
        label=meta.get("label") or "", group_id=meta.get("group_id"), group_type=meta.get("group_type"),
        position=int(meta.get("position") or 0), source_tool_call_id=meta.get("tool_call_id"), meta=extra,
        parent_id=meta.get("repair_of"),
    )


def _artifact_event(artifact: dict, recovered: bool = False) -> dict:
    out = {"id": artifact["id"], "url": artifact["url"], "label": artifact["label"], "group_id": artifact["group_id"],
           "group_type": artifact["group_type"], "position": artifact["position"], "kind": artifact.get("kind") or "image"}
    if (artifact.get("meta") or {}).get("model"):
        out["model"] = artifact["meta"]["model"]
    for key in ['workflow_id', 'plan_step_id']:
        if (artifact.get('meta') or {}).get(key):
            out[key] = artifact['meta'][key]
    if out["kind"] == "file":
        out["name"] = Path(artifact.get("path") or artifact["url"]).name
        if (artifact.get("meta") or {}).get("layer_count"):
            out["layer_count"] = artifact["meta"]["layer_count"]
    return {"call_id": artifact["source_tool_call_id"], "recovered": recovered, "artifact": out}


async def backfill_recovered_job(job_id: str) -> None:
    """服务重启后由后台恢复完成的 Agent 生图：补登产物并追加事件；前端据 recovered 更新卡片、交付画布，
    下一轮开始时再把图片 ID 告诉模型。"""
    job = load_ai_image_job(job_id)
    if job:
        create_job_artifact(job, recovered=True)


def deliver_finished_jobs() -> int:
    """补交付扫描：已完成但结果还没进会话的 Agent 任务，只补登产物和事件，不重新发起任务。
    覆盖工具等待超时后才完成、完成落库与登记产物之间服务重启、扩图由自己的恢复流程完成等情况。"""
    delivered = 0
    for job_id in store.list_undelivered_job_ids():
        job = load_ai_image_job(job_id)
        if job and create_job_artifact(job, recovered=True):
            delivered += 1
    return delivered


def _job_terminal(job: dict | None) -> bool:
    return bool(job) and (job["status"] == "failed" or (job["status"] == "done" and bool(job.get("image_url"))))


def _character_artifact(ctx: ToolContext, artifact_id: str) -> dict | None:
    artifact = store.get_artifact(artifact_id, ctx.user["id"])
    return artifact if artifact and artifact["kind"] == "character_ref" else None


def _with_character_prompt(ctx: ToolContext, prompt: str, ref_ids: Sequence[str]) -> str:
    """这一张用了角色图时，由后端按实际参考图顺序追加人物段，不依赖模型自己写。"""
    current = {person["id"]: person for person in store.turn_characters(ctx.turn_id)}
    people: dict[str, dict] = {}
    others: list[int] = []
    for index, ref_id in enumerate(ref_ids, 1):
        artifact = _character_artifact(ctx, ref_id)
        if not artifact:
            others.append(index)
            continue
        meta = json.loads(artifact.get("meta_json") or "{}")
        card_id = str(meta.get("card_id") or artifact["id"])
        # 这一轮选中的以最新资料为准；模型沿用之前轮次的角色图时用登记时的快照
        person = people.setdefault(card_id, {**(current.get(card_id) or meta.get("person") or {
            "name": artifact["label"], "gender": "", "description": ""}), "indexes": []})
        person["indexes"].append(index)
    return f"{prompt}\n\n{build_character_prompt(list(people.values()), others)}" if people else prompt


async def _generate_one(ctx: ToolContext, index: int, item: dict, *, model: str, variant: str,
                        size: str, resolution: str, refs: list[tuple[bytes, str]], group_id: str | None, group_type: str | None,
                        extra_meta: dict | None = None, shared_ids: Sequence[str] = ()) -> dict:
    written_prompt = str(item.get("prompt") or "").strip()
    label = str(item.get("label") or "").strip()
    # 单张指定的参考图优先：修改多张已有图时，每张只参考它自己的原图
    ref_ids = [str(rid) for rid in item.get("reference_image_ids") or shared_ids]
    kept = [rid for rid in ref_ids if not _character_artifact(ctx, rid)] if item.get("no_character") else ref_ids
    if item.get("reference_image_ids") or kept != ref_ids:
        ref_ids, refs = kept, [_artifact_bytes(ctx, rid) for rid in kept]
    inputs = ctx.state.get('upload_number_inputs') or []
    prompt = _with_character_prompt(ctx, bind_upload_numbers(written_prompt, ref_ids, inputs), ref_ids)
    roles = item.get("reference_roles") or {}
    isolated = []
    request_excludes_action_scene = excludes_action_scene(str(ctx.state.get("request") or ""))
    for i, rid in enumerate(ref_ids):
        artifact = store.get_artifact(rid, ctx.user["id"])
        role = str(roles.get(rid) or "")
        if (artifact and artifact.get("kind") == "skill_ref" and
                (action_only(role) or (request_excludes_action_scene and re.search(r"动作|姿势|pose|action", role, re.I)))):
            cache = ctx.state.setdefault("isolated_action_refs", {})
            if rid not in cache:
                cache[rid] = await asyncio.to_thread(isolate_action, refs[i][0])
            refs = list(refs)
            refs[i] = (cache[rid], f"action_{i + 1}_isolated.png")
            isolated.append(rid)
    if isolated:
        prompt += "\n动作参考已去除原场景并保留原画幅，灰色底仅用于隔离，不是目标背景。环境、地面、墙体、标识和光影必须来自指定场景图。"
    if roles:
        prompt += "\n\n参考图职责（按实际发送顺序，优先于上文的参考图编号）：\n" + "\n".join(
            f"参考图{i + 1}：{roles[rid]}" for i, rid in enumerate(ref_ids) if rid in roles
        )
    uid = ctx.user["id"]
    job_id = uuid.uuid4().hex
    # 和普通生图一样建成可恢复任务：执行锁防重复执行，断点记录上游 task_id，重启后由后台续跑
    meta = {"source": "agent2", "session_id": ctx.session_id, "turn_id": ctx.turn_id, "tool_call_id": ctx.call_id,
            "position": index, "label": label, "group_id": group_id, "group_type": group_type,
            "recovery": {"version": 1, "phase": "queued"}, "execution_prompt": prompt, "chat_session_id": "",
            "variant": variant, "quality": "auto", "reference_storage_job_id": job_id,
            "reference_names": [name for _data, name in refs],
            "reference_image_ids": ref_ids, "reference_roles": roles,
            "isolated_action_reference_ids": isolated, **(extra_meta or {})}
    meta["submission_contract"] = item.get("_submission_contract") or {}
    meta["repair_of"] = item.get("repair_of")
    meta["root_id"] = item.get("_root_id")
    if item.get('_workflow_id'):
        meta.update(workflow_id=item['_workflow_id'], plan_step_id=item['plan_step_id'])
    # 和普通生图一致：2.6 文生图且提示词要动图时出 GIF
    if model in GPT_IMAGE_26_MODELS and not refs and wants_gif_output(prompt):
        meta["output_format"] = "gif"
    # 先落库再交给 execute_image_job（内部统一做同模型 4 并发控制与排队延迟，新任务与恢复扫描共用）
    if refs:
        save_user_refs(uid, job_id, refs)
    save_ai_image_job(job_id=job_id, user_id=uid, status="processing", model=model, prompt=prompt, size=size,
                      provider="auto", resolution=resolution, original_prompt=written_prompt, resolved_prompt=prompt,
                      has_reference=bool(refs), reference_count=len(refs), request_meta=meta, created_at=time.time())
    worker = asyncio.create_task(execute_image_job(
        _main()._execute_ai_image_background, job_id,
        initial={"refs": refs, "username": str(ctx.user.get("username") or "")}))
    _track_background_worker(worker)
    last_progress, waited = -1, 0.0
    try:
        # 以任务记录为准：执行者也可能是抢先认领这条任务的后台恢复扫描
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
                return {"index": index, "label": label, "error": "生成超时，任务仍在后台继续，完成后会补回到会话里"}
            progress = int((job or {}).get("progress") or 0)
            if progress != last_progress:
                last_progress = progress
                await ctx.emit("tool.progress", {"call_id": ctx.call_id, "index": index, "label": label, "progress": progress})
    except asyncio.CancelledError:
        worker.cancel()
        with contextlib.suppress(BaseException):
            await worker
        if ctx.turn_id in user_cancelled:
            # 用户主动停止：不再恢复这条任务；服务重启导致的取消则保留断点，交给后台续跑
            job = load_ai_image_job(job_id)
            if job and job["status"] != "done":
                job_meta = job["request_meta"]
                job_meta.setdefault("recovery", {}).update(phase="cancelled", resuming=False, message="用户已停止")
                save_image_checkpoint(job_id, job_meta, provider=str(job.get("provider") or "auto"),
                                      task_id=str(job.get("task_id") or ""), error="用户已停止", status="failed")
        raise
    if job["status"] != "done":
        return {"index": index, "label": label, "error": str(job.get("error") or "生成失败")[:200]}
    registered = create_job_artifact(job)
    if registered:
        artifact, event = registered
        if ctx.publish:  # 事件已和产物一起落库，这里只推送
            await ctx.publish(event)
    else:  # 已由其它途径登记过
        artifact = store.find_job_artifact(job_id)
    return {"index": index, "label": label, "id": artifact["id"], "url": artifact["url"], "model": model}


async def generate_image(ctx: ToolContext, args: dict) -> dict:
    lock = ctx.state.setdefault("_generation_lock", asyncio.Lock())
    await lock.acquire()
    reserved = False

    def release():
        nonlocal reserved
        if not reserved:
            reserved = True
            lock.release()

    try:
        return await _submit_image(ctx, args, release)
    finally:
        release()


async def _submit_image(ctx: ToolContext, args: dict, release) -> dict:
    if ctx.state.get('submission_confirmation'):
        return {'error': '尚未得到用户对替代方案的明确同意，不能提交图片任务。',
                'clarification': ctx.state['submission_confirmation'],
                'code': 'submission_needs_confirmation', 'submitted': False, 'retryable': False}
    result = await _generate_image(ctx, args, release)
    # Only rejected pre-payment requests are eligible for parameter correction.
    if result.get("error") and result.get("code") != "quota_exceeded":
        if result.get('clarification'):
            ctx.state['submission_confirmation'] = result['clarification']
        result.update(code="submission_needs_confirmation" if result.get("clarification") else "submission_rejected",
                      submitted=False, retryable=not bool(result.get("clarification")))
    return result


def _capability_confirmation(reason: str, option: str) -> dict:
    return {'error': reason, 'clarification': {
        'question': reason + '。尚未提交任务；是否接受以下替代方案？不同意则保留原要求并暂停。',
        'options': [option, '暂停，保留原要求']}}


def _amend_repair_contract(parent: dict, entries: list[dict], turn_id: str) -> dict:
    contract = copy.deepcopy(parent)
    requirements = contract.setdefault('user_requirements', [])
    for entry in entries:
        if entry.get('turn_id') == turn_id and entry not in requirements:
            requirements.append(copy.deepcopy(entry))
    return contract


async def _generate_image(ctx: ToolContext, args: dict, release) -> dict:
    items = args.get("images") or []
    if not isinstance(items, list) or not items:
        return {"error": "images 不能为空，至少给出一张图的 prompt"}
    items = [{k: v for k, v in i.items() if not k.startswith('_')}
             for i in items if isinstance(i, dict) and str(i.get("prompt") or "").strip()]
    if len(items) > MAX_IMAGES_PER_CALL:
        return {"error": f"一次最多生成 {MAX_IMAGES_PER_CALL} 张，请分批"}
    used = int(ctx.state.get("images", 0))
    ctx.state.setdefault("images", used)
    outputs = ctx.state.setdefault('outputs', {})
    ctx.state.setdefault('repair_submissions', sum(bool(v.get('repair_of')) for v in outputs.values()))
    for item in items:
        rid = item.get('repair_of')
        if rid and rid not in outputs:
            artifact = store.get_artifact(rid, ctx.user['id'])
            if artifact and artifact.get('session_id') == ctx.session_id and artifact.get('kind') == 'image':
                meta = artifact.get('meta') or json.loads(artifact.get('meta_json') or '{}')
                outputs[rid] = {**meta, 'label': artifact.get('label') or ''}
    events = store.list_events(ctx.session_id)
    _, latest_text, _ = repair_policy.latest_action(ctx)
    if (outputs and repair_policy.explicit_repair(latest_text)
            and not re.search(r'继续|其余|剩余|另外|新增', latest_text)
            and any(not item.get('repair_of') for item in items)):
        return {'error': '用户本次只要求调整已有图片，请填写对应repair_of，不得续发历史套图或新增镜头。'}
    inputs = turn_inputs(events, ctx.turn_id)
    ctx.state['upload_number_inputs'] = []
    if not any(p.get('uploads') for p in inputs):
        for event in reversed(events):
            payload = event.get('payload') or {}
            if event.get('type') in {'turn.started', 'input.answered'} and payload.get('uploads'):
                ctx.state['upload_number_inputs'] = [payload]
                break
    requested_models: set[str] = set()
    for payload in inputs:
        selected = explicit_models(str(payload.get("text") or payload.get("answer") or ""))
        if selected:
            requested_models = selected
    defaults = ctx.state.setdefault("image_parameter_defaults", {})
    # Retain explicit parameters even when validation rejects this attempt.
    # Do not turn per-image model comparisons into a single shared default.
    for key in ("model", "aspect_ratio", "resolution", "variant"):
        allowed = {"model": IMAGE_MODELS, "aspect_ratio": ASPECT_RATIOS,
                   "resolution": RESOLUTIONS, "variant": ["flare", "sunburst"]}[key]
        if args.get(key) in allowed:
            defaults[key] = args[key]
    if not args.get("model"):
        item_models = {item["model"] for item in items if item.get("model")}
        if len(item_models) == 1 and item_models <= set(IMAGE_MODELS) and all(item.get("model") for item in items):
            defaults["model"] = next(iter(item_models))
    explicit_model = args.get("model")
    args = {**defaults, **args}
    parameter_inputs = inputs + ([{'answer': ctx.state['approved_alternative']}]
                                if ctx.state.get('approved_alternative') else [])
    constraints = explicit_output_parameters(parameter_inputs)
    for key, expected in constraints.items():
        actual = str(args.get(key) or ("1K" if key == "resolution" else "auto"))
        if key == 'aspect_ratio' and expected and expected not in ASPECT_RATIOS:
            return _capability_confirmation(f'当前不支持用户要求的比例 {expected}',
                '允许改用4:5' if expected == '5:6' else '允许改用auto比例')
        if key == 'resolution' and expected and expected not in RESOLUTIONS:
            return _capability_confirmation(f'当前不支持用户要求的分辨率 {expected}', '允许改用1K')
        if expected and actual.upper() != expected.upper():
            return {"error": f"用户明确指定 {key}={expected}，不能提交 {actual}。请保留用户要求修正参数，尚未付费提交。"}
    target = None
    for payload in inputs:
        count = requested_image_count(str(payload.get("text") or payload.get("answer") or ""))
        if count is not None:
            target = count
    if ctx.state.get('approved_alternative'):
        approved_models = explicit_models(ctx.state['approved_alternative'])
        if approved_models:
            requested_models = approved_models
    if len(requested_models) == 1:
        requested_model = next(iter(requested_models))
        supplied_models = {upgrade_seedream_model(item.get("model") or explicit_model or requested_model)
                           for item in items}
        if supplied_models != {requested_model}:
            return {"error": f"用户指定的模型是 {requested_model}，不能改用其他模型。请保留原模型修正参数。"}
        args["model"] = requested_model
        defaults["model"] = requested_model
    ratio = str(args.get("aspect_ratio") or "auto")
    if ratio not in ASPECT_RATIOS:
        return _capability_confirmation(f"当前不支持比例 {ratio}，支持的比例为 {', '.join(ASPECT_RATIOS)}",
                                        '允许改用4:5' if ratio == '5:6' else '允许改用auto比例')
    resolution = str(args.get("resolution") or "1K").upper()
    if resolution not in RESOLUTIONS:
        return _capability_confirmation(f"当前不支持分辨率 {resolution}，支持 {', '.join(RESOLUTIONS)}", '允许改用1K')
    uid = str((ctx.user or {}).get("id") or "") if isinstance(ctx.user, dict) else ""
    explicit_batch_model = str(args.get("model") or "")
    needs_default_model = not explicit_batch_model and any(not item.get("model") for item in items)
    resolved_default = resolve_default_image_model(uid) if needs_default_model else None
    if needs_default_model and not resolved_default:
        _, forbidden = memory_model_preferences(memory.list_memories(uid) if uid else [])
        available = [m for m in IMAGE_MODELS if m not in forbidden]
        if available:
            return {
                "error": (
                    f"默认生图模型已被用户记忆禁用（禁用：{', '.join(sorted(forbidden))}），"
                    f"请显式指定未禁用的 model（可选：{', '.join(available)}）后重试；尚未提交生图。"
                )
            }
        return {"error": "所有可用生图模型均已被用户记忆禁用，请先向用户确认允许使用的模型；尚未提交生图。"}
    model = explicit_batch_model or (resolved_default or "")
    # 每张可以单独指定模型（例如用户要对比几个模型），没填的用整批的 model
    models = [upgrade_seedream_model(item.get("model") or model) for item in items]
    bad = sorted({m for m in models if m not in IMAGE_MODELS})
    if bad:
        return {"error": f"model 只能是 {', '.join(IMAGE_MODELS)}（收到 {', '.join(bad)}）"}
    if SEEDREAM_MODEL in models and resolution not in {"1K", "1.5K", "2K"}:
        return _capability_confirmation("Seedream 5.5 仅支持 1K、1.5K、2K", '允许改用2K')
    if resolution == "8K" and any(m != "nano-banana-3" for m in models):
        return _capability_confirmation("8K 分辨率仅适用于 Nano Banana 3", '允许改用Nano Banana 3，保持8K')
    if any(m != SEEDREAM_MODEL for m in models):
        if resolution == "1.5K":
            return _capability_confirmation("Agent 的 1.5K 分辨率仅适用于 Seedream 5.5，多模型比较需按模型分批生成", '允许改用Seedream 5.5，保持1.5K')
        if ratio in {"2:1", "1:2", "21:9"}:
            return _capability_confirmation("Agent 的 2:1、1:2、21:9 比例仅适用于 Seedream 5.5",
                                            f'允许改用Seedream 5.5，保持{ratio}')
    variant = "sunburst" if args.get("variant") == "sunburst" else "flare"
    shared_ids = [str(rid) for rid in (args.get("reference_image_ids") or [])]
    effective = [item.get("reference_image_ids") or shared_ids for item in items]
    for item, ids in zip(items, effective):
        roles = item.get("reference_roles") or {}
        # Numeric role keys are an unambiguous alias for this exact send list.
        if isinstance(roles, dict) and roles and all(str(k).isdigit() for k in roles):
            if {int(k) for k in roles} == set(range(1, len(ids) + 1)) and len(roles) == len(ids):
                item["reference_roles"] = {ids[int(k) - 1]: value for k, value in roles.items()}
        # Bind upload aliases before validating order; never submit contradictory numbers.
        try:
            item['prompt'] = bind_upload_numbers(item['prompt'], ids, inputs)
        except ValueError as exc:
            return {'error': str(exc)}
        if reference_order_error(inputs, ids, item["prompt"]):
            return {"error": "带编号的参考图必须保持本轮用户上传顺序，技能动作图追加在后面。"
                             "请同时重写 reference_image_ids、prompt 中的编号和 reference_roles 后重试；尚未提交生图。"}
        roles = item.get("reference_roles") or {}
        if not isinstance(roles, dict) or any(rid not in ids for rid in roles):
            ctx.state["images"] = used
            return {"error": "reference_roles 必须以实际传入的图片 ID 为键，不能给未传入的图片分配职责"}
    # Resolve explicit image numbers against this turn's uploads, not history.
    required = set()
    for payload in inputs:
        uploads = [u for u in payload.get("uploads", []) if u.get("kind") != "table"]
        text = str(payload.get("text") or payload.get("answer") or "")
        required.update(numbered_references(text, uploads))
    existing_outputs = ctx.state.get("outputs") or {}

    def _is_in_place_repair(item: dict, ids: Sequence[str]) -> bool:
        parent_id = item.get("repair_of")
        if not parent_id or parent_id not in existing_outputs:
            return False
        orig_ids = (existing_outputs[parent_id] or {}).get("reference_image_ids") or []
        return parent_id in ids and all(rid == parent_id or rid in orig_ids for rid in ids)

    supplied = {rid for ids in effective for rid in ids}
    for item, ids in zip(items, effective):
        if _is_in_place_repair(item, ids):
            supplied.update((existing_outputs[item["repair_of"]] or {}).get("reference_image_ids") or [])
    if required - supplied:
        ctx.state["images"] = used
        return {"error": "遗漏本轮用户明确指定的参考图：" + "、".join(sorted(required - supplied))
                + "。请按本轮要求替换历史参考，修正 reference_image_ids 和 reference_roles 后再生成；不要沿用旧场景。"}
    for item, ids in zip(items, effective):
        # A repair is checked against its original accepted input contract.
        if item.get("repair_of"):
            parent_id = item["repair_of"]
            original = existing_outputs.get(parent_id)
            orig_ids = (original or {}).get("reference_image_ids") or []
            # 允许两种返修方式：原参考图重生成，或基于待修结果图本身做局部精修（例如发丝整理）
            in_place_ok = parent_id in ids and all(rid == parent_id or rid in orig_ids for rid in ids)
            if not original or (orig_ids != list(ids) and not in_place_ok):
                return {"error": "返修对象或参考图不匹配，请使用本轮对应输出的真实 ID 和原始参考图。"}
    if len(required) == 1 and any(
        not required <= set(ids) and not _is_in_place_repair(item, ids)
        for item, ids in zip(items, effective)
    ):
        ctx.state["images"] = used
        return {"error": "本轮只明确指定了一张参考图，每张输出都必须携带：" + "、".join(sorted(required))
                + "。不同输出使用不同参考图时，请按对应关系分批调用。"}
    # 技能参考图（动作包等）通常一张图配一张，放在整批共用参考里时模型往往只登记了一张就让所有图共用
    if len(items) > 1 and any((store.get_artifact(rid, ctx.user["id"]) or {}).get("kind") == "skill_ref"
                              for rid in shared_ids):
        ctx.state["images"] = used
        return {"error": "技能参考图不能放在整批共用的 reference_image_ids 里：请写进每一项自己的 reference_image_ids，"
                         "每张放它自己要用的那张（连同人物、产品、场景图）；确实每张都用同一张时，也在每一项里分别填"}
    registered = set(ctx.state.get("skill_refs") or [])
    if ctx.state.get("skill_ref_attempted"):
        if required and any(not required <= set(ids) for ids in effective):
            return {"error": "技能套图每张输出都必须携带本轮明确指定的参考图，不能只在整批中覆盖。"
                             "如需不同素材分别生成，请先确认对应关系，再分轮执行。"}
        if not registered:
            ctx.state["images"] = used
            return {"error": "这一轮要用技能参考图，但还没有登记成功：按 use_skill_image 返回的 nearby 或技能数据里的真实路径重新登记"}
        # 逐张检查：每一项自己的参考图会替换整批共用的，所以按实际生效的那组判断
        missing = [i + 1 for i, item in enumerate(items)
                   if not registered & {str(rid) for rid in (item.get("reference_image_ids") or shared_ids)}]
        if missing:
            ctx.state["images"] = used
            return {"error": "第 " + "、".join(map(str, missing)) + " 张没有传技能参考图（这一轮登记的是 "
                             + "、".join(sorted(registered)) + "）：把它要用的那张写进它自己的 reference_image_ids"}
    if any(len(ids) > MAX_REFERENCES_PER_IMAGE for ids in effective):
        return {"error": f"一张图最多 {MAX_REFERENCES_PER_IMAGE} 张参考图；不要删除唯一人物、场景或必要商品，"
                         "请先确认哪些重复角度可以省略。"}
    for item, ids in zip(items, effective):
        if len(ids) != len(set(ids)):
            return {"error": "参考图 ID 重复，请合并同图职责并检查是否遗漏了另一件产品，不要用重复图片占位。"}
        roles = item.get("reference_roles") or {}
        if roles and set(roles) != set(ids):
            return {"error": "reference_roles 必须覆盖这一张全部参考图，请按实际顺序明确人物、产品、场景、动作职责。"}
        indexes = [int(match.group(1)) for match in re.finditer(
            r"(?:参考图|reference\s*(?:image\s*)?)\s*([1-9][0-9]*)", item["prompt"], re.I)]
        if indexes and max(indexes) > len(ids):
            return {"error": "提示词引用了不存在的参考图编号，请按实际发送列表修正编号与职责后再生成。"}
        category_error = _action_category_error(ctx, ids)
        if category_error:
            return {"error": category_error, "clarification": {
                "question": _action_category_question(category_error),
                "options": ["保持原分类，重新选择", "允许放宽动作库年龄分类"]}}
    # 这一轮选了人物时，每一张都要真的带上全部人物参考图；用户明确说不要人物的那一张除外
    character_ids = [rid for person in store.turn_characters(ctx.turn_id) for rid in person["artifact_ids"]]
    if character_ids:
        with_characters = [ids for item, ids in zip(items, effective) if not item.get("no_character")]
        if any(not set(character_ids) <= set(ids) for ids in with_characters):
            ctx.state["images"] = used
            return {"error": "这一轮指定了人物，每一张都要把这些人物参考图全部放进 reference_image_ids：" + "、".join(character_ids)
                             + "。修改已有图时和原图一起放；用户明确说某张不要人物时，给那一项设 no_character=true"}
        if any(len(ids) > MAX_REFERENCES_PER_IMAGE for ids in with_characters):
            ctx.state["images"] = used
            return {"error": f"一张图最多 {MAX_REFERENCES_PER_IMAGE} 张参考图，人物参考图不能去掉，请减少其他参考图"}
    preflight = await check_reference_roles(ctx, inputs, read_image=_artifact_bytes,
                                            encode_image=compress_image_to_data_url,
                                            complete=routed_chat_completion)
    if preflight:
        return preflight
    submission_items = [{**item, 'reference_image_ids': list(ids), 'model': models[index],
                         'resolution': resolution, 'aspect_ratio': ratio, 'variant': variant}
                        for index, (item, ids) in enumerate(zip(items, effective))]
    plan_error = skill_plan.submission(ctx, submission_items,
        active_context(events, ctx.turn_id) or ctx.state.get('skill_context') or {})
    if plan_error:
        return plan_error
    submission = await check_submission(ctx, submission_items, shared_ids, read_image=_artifact_bytes,
                                       encode_image=compress_image_to_data_url, complete=routed_chat_completion)
    if submission:
        return submission
    refs = [_artifact_bytes(ctx, rid) for rid in shared_ids]
    outputs = ctx.state.setdefault("outputs", {})
    for index, (item, ids) in enumerate(zip(items, effective)):
        parent_id = item.get("repair_of")
        if parent_id and parent_id not in outputs:
            return {"error": "repair_of 必须是本用户、本会话已生成的图片 ID，不能引用其他用户或会话。"}
        matches = [(rid, value) for rid, value in outputs.items()
                   if value.get("reference_image_ids") == list(ids) and item.get('label')
                   and value.get('label') == item['label']]
        if not parent_id and ctx.state.get('skill_repair_limit') and matches:
            return {'error': '这个镜头已有结果，需要调整时请填写对应图片的repair_of，不能作为新镜头重复提交。'}
        if parent_id:
            parent = outputs[parent_id]
            item["label"] = parent.get("label") or item.get("label") or ""
            parent_roles = (parent.get("submission_contract") or {}).get("reference_roles")
            parent_ref_ids = parent.get("reference_image_ids") or []
            in_place = parent_id in ids and all(rid == parent_id or rid in parent_ref_ids for rid in ids)
            if parent_roles and not in_place and item.get("reference_roles") != parent_roles:
                return {"error": "返修必须保留对应输出的原始参考职责，不能改变人物、场景或动作分工。"}
            if not in_place and list(ids) != parent_ref_ids:
                return {"error": "返修必须保留对应输出的原始参考图，不能偷换参考职责。"}
            item["_root_id"] = parent.get("root_id") or parent_id
        codes = set()
        for rid in ids:
            artifact = store.get_artifact(rid, ctx.user["id"]) or {}
            extra = artifact.get("meta") or json.loads(artifact.get("meta_json") or "{}")
            path = PurePosixPath(str(extra.get("path") or "").replace("\\", "/"))
            if "action-packs" in path.parts and re.fullmatch(r"\d{4}", path.stem):
                codes.add(path.stem)
        item["_submission_contract"] = {
            "label": item.get("label") or "", "prompt": item["prompt"],
            "reference_image_ids": list(ids), "reference_roles": item.get("reference_roles") or {},
            "model": models[index], "resolution": resolution, "aspect_ratio": ratio,
            "user_requirements": scoped_requirements(conversation_requirements(events, ctx.turn_id), codes),
        }
        if parent_id and parent.get("submission_contract"):
            # Preserve accepted constraints, adding only new user-authored amendments.
            # Never promote the Agent's repair prompt to a user requirement.
            item['_submission_contract'] = _amend_repair_contract(parent['submission_contract'],
                item['_submission_contract']['user_requirements'], ctx.turn_id)
    repair_error = repair_policy.check(ctx, items, outputs)
    if repair_error:
        return repair_error
    initial_submissions = used - ctx.state['repair_submissions']
    new_count = sum(not item.get('repair_of') for item in items)
    if target and initial_submissions + new_count > target:
        return {"error": f"用户要求 {target} 个镜头，本轮已提交 {initial_submissions} 个，本次不能再提交 {new_count} 个新镜头。请勿超量付费。"}
    from ..ai_image import can_route_image_via_sub2api
    from ..usage_quota import QuotaExceededError, SUB2API_IMAGE_HINT, check_user_quota
    all_can_free = all(
        can_route_image_via_sub2api(
            models[idx],
            resolution=resolution,
            size=ratio,
            variant=variant,
            gif_output=bool(not (item.get("reference_image_ids") or shared_ids) and wants_gif_output(item.get("prompt") or "")),
        )
        for idx, item in enumerate(items)
    )
    try:
        check_user_quota(
            ctx.user,
            action="AI 生图",
            allow_free_route=all_can_free,
            free_route_hint=SUB2API_IMAGE_HINT,
        )
    except QuotaExceededError as exc:
        return {"error": exc.message, "code": "quota_exceeded", "submitted": False, "retryable": False}
    repair_policy.reserve(ctx.state, items)
    ctx.state['repair_submissions'] += len(items) - new_count
    await skill_plan.reserve(ctx, items)
    active_plan = skill_plan.current(ctx)
    if active_plan:
        for item in items:
            item['_workflow_id'] = active_plan['id']
            item['prompt'] += '\n来自用户要求和技能流程的执行约束：' + active_plan['constraints']
            item['_submission_contract'].update(prompt=item['prompt'], execution_constraints=active_plan['constraints'],
                                                workflow_id=active_plan['id'], plan_step_id=item['plan_step_id'])
    ctx.state["images"] = used + len(items)
    release()  # Reserve atomically; paid jobs can still run concurrently.
    group_type = args.get("group_type") if args.get("group_type") in {"set", "variant"} else None
    group_id = ("grp_" + uuid.uuid4().hex[:8]) if group_type else None
    results = await asyncio.gather(*[
        _generate_one(ctx, i, item, model=models[i], variant=variant, size=ratio, resolution=resolution, refs=refs,
                      group_id=group_id, group_type=group_type, shared_ids=shared_ids)
        for i, item in enumerate(items)
    ])
    ok = [r for r in results if r.get("id")]
    failed = [r for r in results if r.get("error")]
    for index, result in enumerate(results):
        if not result.get("id"):
            continue
        item = items[index]
        outputs[result["id"]] = {"label": result.get("label") or item.get("label"),
            "reference_image_ids": list(item.get("reference_image_ids") or shared_ids),
            "repair_of": item.get("repair_of"), "root_id": item.get("_root_id"),
            "submission_contract": item["_submission_contract"]}
    return {"images": ok, "failed": failed, "group_id": group_id}


def _action_category_error(ctx, ids):
    request = str(ctx.state.get("request") or "")
    if any(clause.strip() == "允许放宽动作库年龄分类" for clause in request.splitlines()):
        return None
    categories = re.findall(r"(大童|中童|小童|幼童)(?:的)?动作(?:包|库|参考)", request)
    if len(set(categories)) != 1:
        return None
    expected = categories[0]
    for rid in ids:
        artifact = store.get_artifact(rid, ctx.user["id"]) or {}
        meta = artifact.get("meta") or json.loads(artifact.get("meta_json") or "{}")
        parts = PurePosixPath(str(meta.get("path") or "").replace("\\", "/")).parts
        if artifact.get("kind") != "skill_ref" or "action-packs" not in parts:
            continue
        actual = set(parts) & {"大童", "中童", "小童", "幼童"}
        if actual and actual != {expected}:
            return f"用户指定{expected}动作包，但 {rid} 来自{'/'.join(sorted(actual))}分类。尚未付费提交。"
    return None


def _action_category_question(category_error: str) -> str:
    """将内部动作分类校验错误转成面向用户的自然语言提问（不含内部图片 ID 和计费护栏措辞）。"""
    match = re.search(r"用户指定(大童|中童|小童|幼童)动作包，但\s+\S+\s+来自([^。]+)分类", category_error)
    if match:
        expected, actual = match.group(1), match.group(2)
        return f"当前匹配到的动作参考来自{actual}分类，与你指定的{expected}动作包不一致。是否允许放宽动作库年龄分类？"
    return "当前匹配到的动作参考年龄分类与指定条件不一致，是否允许放宽动作库年龄分类？"


# ── analyze_image ─────────────────────────────────────────────────────────────

async def analyze_image(ctx: ToolContext, args: dict) -> dict:
    from ..model_routing import has_free_model_route
    from ..usage_quota import QuotaExceededError, check_user_quota
    try:
        check_user_quota(ctx.user, action="AI 识图", allow_free_route=has_free_model_route("vlm"))
    except QuotaExceededError as exc:
        return {"error": exc.message, "code": "quota_exceeded"}
    data, _name = _artifact_bytes(ctx, args.get("image_id"))
    question = str(args.get("question") or "").strip() or "描述这张图：主体是什么、外观特征、颜色材质、构图和风格，图里有哪些文字。"
    question += "\n动作只描述可见道具、支撑物、脚手接触关系，不得补出不存在的滑板。图片的平台编号由上传元数据确定，不是视觉判断任务。"
    original_size = None
    try:
        from PIL import Image
        with Image.open(io.BytesIO(data)) as source:
            original_size = {"width": source.width, "height": source.height}
    except (OSError, ValueError):
        pass
    reference_ids = list(dict.fromkeys(args.get("reference_image_ids") or []))
    artifact = store.get_artifact(str(args.get("image_id") or ""), ctx.user["id"])
    if artifact:
        question += "\n当前被检查素材登记：" + str(artifact.get("label") or "")
        question += "\n若此图是场景素材，动作适配只判断其空间、地面、墙面是否可供合成目标动作；原有人物未做该动作或未持有道具，不代表不适配，不能拿场景人物的姿势否定动作包。"
    expected = []
    meta = {}
    contract = {}
    if artifact and artifact.get("source_tool_call_id"):
        meta = artifact.get("meta") or json.loads(artifact.get("meta_json") or "{}")
        expected = meta.get("reference_image_ids") or []
        if not expected:
            for event in store.list_events(artifact["session_id"]):
                payload = event["payload"]
                if event["type"] != "tool.started" or payload.get("tool") != "generate_image" or payload.get("call_id") != artifact["source_tool_call_id"]:
                    continue
                original = payload.get("args") or {}
                position = int(artifact.get("position") or 0)
                images = original.get("images") or []
                if position < len(images):
                    expected = images[position].get("reference_image_ids") or original.get("reference_image_ids") or []
                break
    # Generated-image inspection uses the actual source references by default.
    reference_ids = list(dict.fromkeys([*reference_ids, *expected]))
    contract = meta.get("submission_contract") or (ctx.state.get("outputs", {}).get(args.get("image_id")) or {}).get("submission_contract") or {}
    if contract and meta.get('repair_of') and artifact.get('source_tool_call_id'):
        # Older repair artifacts may lack amendments. Recover only user input
        # before that exact submission; later chat must not rewrite an old image.
        source_events = store.list_events(artifact['session_id'])
        for index, event in enumerate(source_events):
            payload = event.get('payload') or {}
            if (event.get('type') == 'tool.started' and payload.get('tool') == 'generate_image'
                    and payload.get('call_id') == artifact['source_tool_call_id']):
                source_turn = event['turn_id']
                codes = set(re.findall(r'(?<!\d)\d{4}(?!\d)', str(contract.get('label') or '')))
                entries = scoped_requirements(conversation_requirements(source_events[:index], source_turn), codes)
                contract = _amend_repair_contract(contract, entries, source_turn)
                break
    if expected or contract:
        question += "\n这是生成结果验收，不是图片描述。按用户要求分别检查人物、商品、场景、动作、表情、机位和构图，每项回答符合/不符合/无法判断及可见证据。场景必须对照指定场景图，带入动作图独有的背景、海报、招牌才是不符合；指定场景原有门窗、涂鸦、木牌、装饰均属于场景，不得凭空要求删除。只去除场景原人物，不等于删除场景标识。"
        if contract:
            question += "\n该输出实际提交合同：" + json.dumps(contract, ensure_ascii=False)
            question += "\n用户要求按时间排序：明确的新修改覆盖冲突的旧要求，其余旧约束继续保留。不得用旧版要求否定用户已指定的返修。"
        else:
            history = conversation_requirements(store.list_events(ctx.session_id), ctx.turn_id)
            question += "\n用户要求（按时间，仅适用于明确指向本图的部分）：" + json.dumps(
                history or [{"text": str(ctx.state.get("request") or "")}], ensure_ascii=False)
            question += "\n该输出提交提示词：" + str(meta.get("prompt") or "")
        question += "\n逐图范围：仅检查当前标签/动作编号。其他输出的专属动作与道具不可扩大到本图；"
        question += "用户已确认的替代物/新增物优先，不得再因其与原参考外观不同判错。不确定的动作不制造新限制。"
        question += "\n只以用户原话、每张原始参考图职责和可见事实验收，不继承上一轮验收的断言，不把 Agent 返修时自加的要求当作用户要求。商品细节必须先描述原商品图的可见特征，再判断成图差异，不能凭记忆比较。"
        question += "\n参考职责：" + json.dumps(meta.get("reference_roles") or {}, ensure_ascii=False)
        question += "\n按可见证据验收，不得把商品自带兜帽当成额外添加的帽子，不得在鞋子完整入画时声称裁切；仅透视、褶皱、开合穿法不同不等于款式不符。动作与机位允许自然摄影误差，但不得省略核心动作或替换背景。"
        question += "\n动作包允许中性功能物替换时，比较握持位置、方向和接触关系，不要求复制原道具外观；场景允许因全身构图与机位改变而调整取景范围，画外木牌等非核心装饰不可见不等于换错场景。"
    if len(reference_ids) > MAX_REFERENCES_PER_IMAGE:
        return {"error": f"最多对照 {MAX_REFERENCES_PER_IMAGE} 张参考图"}
    comparisons = []
    for index, rid in enumerate(reference_ids):
        ref, _ = _artifact_bytes(ctx, rid)
        comparisons.extend([
            {"type": "text", "text": f"对照参考图{index + 1}（{rid}），唯一职责：{(meta.get('reference_roles') or {}).get(rid, '按用户说明')}。只比较此职责，不比较其余部分："},
            {"type": "image_url", "image_url": {"url": compress_image_to_data_url(ref, 1024)}},
        ])
    question += "\n原始文件尺寸（程序读取，优先于视觉估计）：" + json.dumps(original_size)
    question += "。发送给你的是缩略预览，不得猜测原图像素、判断1K/2K达标或用单图检查整组张数。"
    payload = {
        "messages": [{"role": "user", "content": [
            {"type": "text", "text": question + '\n第一张为待检查图片，后续为对照参考图。没有对照图时不得声称一致性已验证。'
             '只返回JSON：{"status":"pass/fail/uncertain","analysis":"中文证据，不超过600字",'
             '"issues":[{"requirement":"本图用户要求原文或提交合同引用","evidence":"可见偏差"}]}。'
             'fail仅用于明确适用于本图且有可见证据的偏差；无法判断用uncertain。'},
            {"type": "image_url", "image_url": {"url": compress_image_to_data_url(data, 1024)}},
            *comparisons,
        ]}],
        "max_tokens": 1400, "temperature": 0,
    }
    resp = await routed_chat_completion("vlm", payload, timeout=60)
    content = (((resp.json() or {}).get("choices") or [{}])[0].get("message") or {}).get("content") or ""
    status, issues = "uncertain", []
    try:
        checked = json.loads(re.sub(r"^```(?:json)?\s*|\s*```$", "", str(content).strip()))
        if not isinstance(checked, dict) or checked.get("status") not in {"pass", "fail", "uncertain"}:
            raise ValueError("invalid inspection")
        if not isinstance(checked.get("issues", []), list):
            raise ValueError("invalid issues")
        status = checked["status"]
        issues = [issue for issue in checked.get("issues", []) if isinstance(issue, dict)
                  and issue.get("requirement") and issue.get("evidence")]
        if contract:
            source = json.dumps(contract, ensure_ascii=False)
            issues = [issue for issue in issues if str(issue["requirement"]) in source
                      and not re.search(r"分辨率|像素|\d+\s*[x×]\s*\d+|(?:1|2|4)K|仅.{0,4}一张|未见.{0,4}[四4]张",
                                        str(issue["requirement"]) + str(issue["evidence"]), re.I)]
        if status == "fail" and not issues:
            status = "uncertain"
        content = ("本次检查没有提供可核实且适用于当前输出的偏差依据，不能据此自动返修。"
                   if checked["status"] == "fail" and not issues else str(checked.get("analysis") or ""))
    except (ValueError, TypeError):
        pass
    inspection = {"status": status, "analysis": str(content).strip(), "issues": issues,
                  "original_size": original_size}
    ctx.state.setdefault("inspections", {})[str(args.get("image_id"))] = inspection
    result = {**inspection, "image_id": args.get("image_id"), "reference_image_ids": reference_ids,
            "verification_scope": "reference_comparison" if reference_ids else "single_image_only",
            "verification_note": "已提供对照图，结论仍以实际检查为准" if reference_ids else "未提供对照图，不能据此确认人物、商品、场景一致"}
    image_id = str(args.get('image_id') or '')
    if status == 'fail' and image_id in ctx.state.get('outputs', {}) and not ctx.state.get('workflow_id'):
        result['clarification'] = repair_policy.question(ctx.state['outputs'], [image_id], ctx.state['inspections'])
    return result


# ── ask_user（挂起轮次，由引擎处理）──────────────────────────────────────────

async def ask_user(ctx: ToolContext, args: dict) -> dict:  # 不会被直接执行
    return {}


# ── 技能 ──────────────────────────────────────────────────────────────────────

def _load_skill(ctx: ToolContext, name: str):
    is_admin = bool(isinstance(ctx.user, dict) and ctx.user.get("role") == "admin")
    skill = load_agent_skill(
        settings.agent_skill_paths, settings.root_dir, str(name or "").strip(),
        _main()._user_skill_dir(ctx.user), include_hidden=is_admin,
    )
    if not skill:
        raise ValueError(f"技能 {name} 不存在")
    return skill


# 技能原文常为别的 Agent 环境写成（写文件、跑脚本、自评迭代），加载时附上本平台的执行方式
SKILL_PLATFORM_NOTE = """

# 在 DesignFlow 里执行技能
技能原文可能是为别的 Agent 环境写的，和下面的规定冲突时以这里为准；技能里的审美规律、默认值、检查清单、prompt 写法和硬规则照常使用。
- 技能要求动手前或拼 prompt 时要读的参考文件、示例，先用 read_skill_file 读完再出图，不要凭技能主文件自己发挥。
- 技能里提到的生图工具（MCP、API、命令行）都换成 generate_image：画幅传 aspect_ratio，参考图传对话里的图片 ID，用户没指定模型时不传 model。一次调用只有一个画幅，画幅不同的几张按画幅分几次调用；互不依赖的几张放进同一次调用。
- 技能的工作流程是执行依据。读完技能及其指定资料后按实际顺序和依赖执行，不用平台默认值擅自增删步骤。逐图生成不能替换成一次生成拼图；技能未要求的确认、评分、检查或返修，不得自行添加。
- 多步生图流程可用plan_skill记录交付清单、依赖、所需核查和确认点，步骤ID及内容来自技能而非平台模板；明确的请求直接执行，不额外要求用户批准内部计划。只有意图不明、规则冲突或能力受限需改方案时才询问。使用计划后每张填plan_step_id；不得省略仍未完成的交付项。
- 执行前区分本平台可完成的步骤与不支持的步骤。普通技能需要拼版脚本时，明确告知无法自动完成该脚本拼版，可建议只交付各张单图，但必须用ask_user等用户明确同意后才能采用这个替代方案；不能用整页生图代替真实排版，不能声称整套已完成。白名单允许的工具以白名单说明为准。
- 技能规定了 prompt 写法时按技能写，可以写成完整的英文 prompt，不受"以用户原话为主体"的限制；label 写中文的镜头名或内容名。
- 技能要用产品图、用户给了货号却没给图时，先用 find_product_images 取图再作参考图；只作参考时填 show=false，不把商品图发到对话和画布。
- 技能要用自己目录里的图片（动作参考、示例图等）作参考或要求打开查看时，先用 use_skill_image 登记成图片 ID，再传给 generate_image 的 reference_image_ids 或 analyze_image；若只是用 analyze_image 查看样张/版式示例（不作为生图参考图传入），调用 use_skill_image 时传 purpose="inspect"；技能规定每张图都要用某张参考图（例如每张一个动作包原图）时，每一张都要真的把那张图登记并传进去，不能只用文字描述代替；技能参考图不够每张一张时，按技能规则跨分类挑整体兼容的，或者重复使用，并在回复里一句话说明；每张图只传它自己要用的那几张参考图（用每一项的 reference_image_ids），同时要把用户给的人物图、产品图、场景图一起放进去。在 prompt 里写清每张参考图的职责（第几张参考图只取动作和机位、第几张只取人物身份等），编号严格按这一张的 reference_image_ids 顺序；同一张图承担几个职责（例如人物图里穿的就是要展示的衣服）时只传一次，在同一个编号下写明它的几个职责。
- 技能要求首次生图前确认生图方式、模型、分辨率等并保存设置时：本平台没有外部 API，直接用平台模型和技能建议的比例，不要用 ask_user 确认生图方式、模型、分辨率、格式，直接生成；用户主动指定的模型、比例、分辨率，用 remember 记成偏好，代替写设置文件。
- 技能里要在用户本机运行、写入本机路径或修改技能文件的维护流程（同步素材库、重建索引等），这里做不了：告诉用户需要在自己电脑上运行，完成后重新上传技能。
- 不写文件：技能要求保存到输出目录、写 prompt 记录、日志或结果表文件时都跳过。平台会把每张图的 prompt 和参数记在卡片上，图片自动放进画布。
- 不运行脚本，也不改写技能文件。技能要求运行脚本时，先用 read_skill_file 读脚本，读得到就按脚本逻辑自己完成（例如按脚本里的选项随机抽取；查询脚本就用 read_skill_file 读它查的数据文件，按同样的条件自己筛选）；读不到就告诉用户这个功能在这里用不了。
- 只读事实核查与付费返修是两回事：按技能要求检查，发现问题先把具体偏差反馈给用户，让用户选择返修或保留当前结果。所有技能（包括白名单）都禁止根据自检结果自动付费返修；技能里的自动重试要求不构成用户授权。用户每次明确发起返修才执行对应调整；不限制累计返修次数，但一次确认不授权持续自动重试。不能因人物或参考图相同，把新视角算成返修。计划只执行声明的inspect和confirm节点。
- 用户只要提示词、不要出图时，不调用 generate_image，按技能要求的格式（例如中英文各一版）直接在回复里给出完整提示词。
- 出图后的回复仍按平台规则保持简短，不贴 prompt 和评分表；按默认值补了什么、因检查改了什么，一句话说明。技能列了已知局限且这次画面涉及时，提醒一句并给出技能里写的办法。用户要 prompt 时再给。
"""


def _whitelisted_platform_note(skill) -> str:
    """白名单只开放声明的工具与只读检查，不授予自动付费返修。"""
    scripts = allowed_scripts(skill)
    img_scripts = image_output_scripts(skill)
    repairs = self_check_repairs(skill)
    lines = SKILL_PLATFORM_NOTE.splitlines()
    if scripts:
        lines = [line for line in lines if not line.startswith("- 不运行脚本")]
    if img_scripts:
        # 已白名单授权拼版/合成脚本时，移除“普通技能无法拼版”的误导句，避免模型跳过逐格生图或放弃拼版
        lines = [line for line in lines if not line.startswith("- 执行前区分本平台可完成的步骤")]
    extra = ["", "# 这个技能已加入平台白名单（以下规则优先于上面和通用规则）"]
    if scripts:
        extra.append(
            "- 可以用 run_skill_script 运行技能声明的脚本：" + "、".join(scripts) + "。技能要求运行这些脚本时直接调用，"
            "不要自己读数据文件代替；命令行参数按技能写法逐个拆开放进 args（不要写 python 和脚本路径，不要整段命令），"
            f"需要传入文件的参数（例如要检查的最终提示词）把内容放进 input_text，对应参数写 {INPUT_FILE_PLACEHOLDER}。"
            "脚本输出里的图片路径已是技能内的相对路径，可以直接交给 use_skill_image。没有列出的脚本仍然不运行，按读脚本自己完成的方式处理；"
            "技能里修改资料库、同步素材、重建索引的维护脚本不在这里运行。")
    if img_scripts:
        extra.append(
            "- 以下脚本支持图片拼版/合成输出：" + "、".join(img_scripts) + "。"
            "【硬性要求】严禁用单张 generate_image 直接生成整页多格拼图！必须严格按技能逐格单独调用 generate_image 生成每张单图，"
            "全部单图定稿后，再调用 run_skill_script 运行拼版脚本合成最终成品页。"
            "在 args 里可以直接传入对话中的图片 ID（写 img_xxx 或 {image:img_xxx}），"
            f"输出路径参数（如 --out）写 {OUTPUT_FILE_PLACEHOLDER}，并可用 output_label 写中文成品名；"
            "平台会自动把脚本生成的图片展示到对话卡片和画布，并返回一个新的图片 ID。"
            "查看技能目录里的多格拼版样张时，use_skill_image 必须传 purpose=\"inspect\"，且绝不能把多格样张传入 generate_image。")
    if repairs:
        extra.append(
            "- 出图后按技能的检查项逐张自检：用 analyze_image 看每张结果，问题要写具体（列出技能要求检查的人物身份、服装、"
            "手脚、动作、表情、眼神、机位、景别、构图等），对照选用的动作包和参考图判断。发现问题必须先反馈给用户，"
            "由用户决定返修或保留结果，不能自动重新生成。检查不确定时如实说明；用户仍可主动要求调整。"
            "没有累计返修次数上限，每次用户明确发起才执行，不可把一次授权解释为无限自动重试。"
            "返修填写repair_of为对应输出img_ ID，保留原label、参考图及职责；不得把某张专属道具扩展到其他图。"
            "原图尺寸以original_size为准，不能用缩略图猜像素。内部核对时以各输出实际检查与返修记录为准，不得凭第几张记忆编造。"
            "回复用户时说明具体可见偏差和已执行的调整，保留原图，不展示内部图片ID或技术记录。")
    return "\n".join(lines + extra) + "\n"


async def load_skill(ctx: ToolContext, args: dict) -> dict:
    skill = _load_skill(ctx, args.get("name"))
    # Legacy checkpoint name: only a self-check flag, never repair authority or a cap.
    ctx.state["skill_repair_limit"] = self_check_repairs(skill)
    note = _whitelisted_platform_note(skill) if whitelist_entry(skill) is not None else SKILL_PLATFORM_NOTE
    return {"name": skill.name, "content": build_skill_context(skill) + note,
            "references": skill.references, 'allowed_scripts': allowed_scripts(skill)}


_IMAGE_ARG_RE = re.compile(r"^\{image:([^}]+)\}$")
_BARE_IMG_ID_RE = re.compile(r"^img_[A-Za-z0-9_-]+$")


def _resolve_script_image_args(ctx: ToolContext, raw_args: list, *, allow_bare_ids: bool) -> tuple[dict[str, Path], str | None]:
    """把脚本参数里的 {image:img_xxx}（以及图片输出脚本的裸 img_xxx 或 --flag=img_xxx）解析为当前用户有权访问的本地路径。"""
    resolved: dict[str, Path] = {}
    for item in raw_args:
        token = str(item)
        candidates = [token]
        if token.startswith("--") and "=" in token:
            candidates.append(token.split("=", 1)[1])
        for cand in candidates:
            match = _IMAGE_ARG_RE.match(cand)
            if match:
                img_id = match.group(1).strip()
            elif allow_bare_ids and _BARE_IMG_ID_RE.match(cand):
                img_id = cand
            else:
                continue
            artifact = store.get_artifact(img_id, ctx.user["id"])
            if not artifact:
                return {}, f"找不到图片 {img_id}，请使用对话里出现过的图片 ID"
            path = Path(artifact["path"])
            if not path.is_file():
                return {}, f"图片 {img_id} 的文件已不存在"
            resolved[cand] = path
    return resolved, None


async def run_skill_script(ctx: ToolContext, args: dict) -> dict:
    skill = _load_skill(ctx, args.get("name"))
    script = str(args.get("script") or "")
    for allowed in allowed_scripts(skill):
        if script == allowed.replace("/", "."):
            args = {**args, "script": allowed}
            script = allowed
            break
    raw_args = args.get("args")
    clean_raw_args = list(raw_args) if isinstance(raw_args, list) else []
    if (skill.name == "kids-lookbook" and script == "scripts/build_prompt_context.py"
            and script in allowed_scripts(skill) and clean_raw_args):
        for i, flag in enumerate(clean_raw_args[:-1]):
            selector = str(clean_raw_args[i + 1])
            if flag != "--id" or not re.fullmatch(r"\d{4}", selector):
                continue
            try:
                content = await asyncio.to_thread(
                    (skill.source_path / "references/action-packs.json").read_text, encoding="utf-8-sig")
                data = json.loads(content)
            except (OSError, ValueError):
                return {"error": "动作包登记数据无法读取，未运行提示词组装脚本。"}
            packs = data.get("action_packs", []) if isinstance(data, dict) else []
            matches = [pack for pack in packs if isinstance(pack, dict)
                       and selector in {pack.get("asset_id"), pack.get("id")}]
            if len(matches) != 1 or not isinstance(matches[0].get("id"), str) or not matches[0]["id"]:
                return {"error": f"素材编号 {selector} 未唯一对应动作包，请使用查询返回的完整动作包 ID。"}
            clean_raw_args[i + 1] = matches[0]["id"]
    if (skill.name == "kids-lookbook" and script.endswith("query_action_packs.py")
            and clean_raw_args):
        for i, arg in enumerate(clean_raw_args[:-1]):
            if arg == "--id" and re.fullmatch(r"\d{4}", str(clean_raw_args[i + 1])):
                clean_raw_args[i] = "--asset-id"
        selectors = [(i, clean_raw_args[i + 1]) for i, value in enumerate(clean_raw_args[:-1])
                     if value == "--asset-id"]
        if len(selectors) > 1:
            positions = {j for i, _ in selectors for j in (i, i + 1)}
            common = [v for i, v in enumerate(clean_raw_args) if i not in positions]
            results = await asyncio.gather(*[asyncio.to_thread(
                _run_skill_script, skill, script,
                common + ["--asset-id", value], None) for _, value in selectors])
            return {"queries": results, "note": "多个素材编号已逐个精确查询，避免命令行只保留最后一个编号。"}

    rel = PurePosixPath(script.strip().lstrip("/").replace("\\", "/")).as_posix()
    is_image_output = rel in image_output_scripts(skill)
    image_paths, img_error = _resolve_script_image_args(ctx, clean_raw_args, allow_bare_ids=is_image_output)
    if img_error:
        return {"error": img_error}

    input_text = args.get("input_text") if isinstance(args.get("input_text"), str) else None
    job_id = ""
    output_path: Path | None = None
    safe_uid = ""
    inferred_label = ""
    if is_image_output:
        safe_uid = _safe_user_id(ctx.user["id"])
        for i, val in enumerate(clean_raw_args):
            s = str(val)
            if s in {"--out", "-o"} and i + 1 < len(clean_raw_args):
                nxt = str(clean_raw_args[i + 1])
                if nxt != OUTPUT_FILE_PLACEHOLDER:
                    inferred_label = Path(nxt).stem
            elif s.startswith("--out="):
                raw_out = s.split("=", 1)[1]
                if raw_out and raw_out != OUTPUT_FILE_PLACEHOLDER:
                    inferred_label = Path(raw_out).stem
            elif s.startswith("-o") and len(s) > 2:
                raw_out = s[2:]
                if raw_out != OUTPUT_FILE_PLACEHOLDER:
                    inferred_label = Path(raw_out).stem
        job_id = uuid.uuid4().hex
        output_path = settings.output_path / "ai-images" / safe_uid / "skill-outputs" / f"{job_id}.png"

    if image_paths or output_path is not None:
        result = await asyncio.to_thread(
            _run_skill_script, skill, script, clean_raw_args, input_text,
            image_paths=image_paths or None, output_path=output_path,
        )
    else:
        result = await asyncio.to_thread(
            _run_skill_script, skill, script, clean_raw_args, input_text,
        )

    out_file_str = result.pop("output_file", None) if isinstance(result, dict) else None
    if out_file_str and output_path is not None:
        out_file = Path(out_file_str)
        if out_file.is_file():
            url = f"/ai-images/{quote(safe_uid)}/skill-outputs/{quote(out_file.name)}"
            label = str(args.get("output_label") or inferred_label or f"{skill.name} 拼版").strip()
            registered = store.register_job_artifact(
                job_id, ctx.turn_id, lambda a: _artifact_event(a),
                session_id=ctx.session_id, user_id=ctx.user["id"],
                url=url, path=str(out_file), label=label, source_tool_call_id=ctx.call_id,
                meta={"operation": "skill_script", "skill": skill.name, "script": rel},
            )
            artifact, event = registered
            if ctx.publish:
                await ctx.publish(event)
            result["images"] = [{"id": artifact["id"], "url": url, "label": label}]
    return result


async def read_skill_file(ctx: ToolContext, args: dict) -> dict:
    skill = _load_skill(ctx, args.get("name"))
    text = load_reference_text(skill, str(args.get("path") or ""))
    if text is None:
        return {"error": "文件不存在或不在技能目录内"}
    return {"path": args.get("path"), "content": text[:SKILL_CONTEXT_MAX_CHARS]}


SKILL_IMAGE_SUFFIXES = IMAGE_SUFFIXES  # 和上传保存的图片格式保持一致
MAX_SKILL_IMAGES_PER_CALL = 12


def _nearby_skill_images(root: Path, target: Path, limit: int = 20) -> list[str]:
    """路径写错时，列出最近一级存在的目录下的图片，方便模型改用真实路径。"""
    folder = target if target.is_dir() else target.parent
    while not folder.is_dir() and folder != root:
        folder = folder.parent
    if not folder.is_relative_to(root):
        folder = root
    found = sorted(p for p in folder.rglob("*") if p.suffix.lower() in SKILL_IMAGE_SUFFIXES and p.is_file())
    return [p.relative_to(root).as_posix() for p in found[:limit]]


async def use_skill_image(ctx: ToolContext, args: dict) -> dict:
    """把技能目录里的图片（动作参考、示例图等）登记成对话图片 ID，供参考图和看图使用。
    不发事件：不进对话卡片，也不放进画布。
    purpose="inspect" 表示仅用于 analyze_image 查看样张/版式，不触发后续生图必须携带技能参考图的强校验。"""
    skill = _load_skill(ctx, args.get("name"))
    root = skill.source_path.resolve()
    paths = [str(p or "").strip().lstrip("/") for p in (args.get("paths") or [])][:MAX_SKILL_IMAGES_PER_CALL]
    purpose = str(args.get("purpose") or "reference").strip().lower()
    inspect_only = purpose == "inspect"
    if not inspect_only:
        ctx.state["skill_ref_attempted"] = True
    images, errors = [], []
    for rel in paths:
        src = (root / rel).resolve()
        if not rel or not src.is_relative_to(root) or src.suffix.lower() not in SKILL_IMAGE_SUFFIXES or not src.is_file():
            errors.append({"path": rel, "error": "不是技能目录里的图片", "nearby": _nearby_skill_images(root, src)})
            continue
        # 复制一份：技能被删除或重新上传后，会话里的图片 ID 仍然可用
        name = f"{uuid.uuid4().hex}{src.suffix.lower()}"
        out = settings.output_path / "ai-images" / ctx.user["id"] / "skill-refs" / name
        out.parent.mkdir(parents=True, exist_ok=True)
        await asyncio.to_thread(out.write_bytes, await asyncio.to_thread(src.read_bytes))
        artifact = store.create_artifact(
            session_id=ctx.session_id, user_id=ctx.user["id"],
            kind="skill_inspect" if inspect_only else "skill_ref",
            url=f"/ai-images/{quote(ctx.user['id'])}/skill-refs/{name}", path=str(out),
            label=f"{skill.name} {rel}", source_tool_call_id=ctx.call_id,
            meta={"operation": "skill_inspect" if inspect_only else "skill_ref",
                  "skill": skill.name, "path": rel, "purpose": purpose})
        images.append({"id": artifact["id"], "path": rel})
    if not inspect_only:
        ctx.state.setdefault("skill_refs", []).extend(i["id"] for i in images)
    return {"images": images, "failed": errors}


# ── special_compose（特殊品，编排逻辑从前端下沉到这里）──────────────────────

def _pick_special_group(full: bool) -> list:
    templates = _main().list_templates()
    frames = [t for t in templates if (t.is_special_full if full else (t.is_special and not t.is_special_full))]
    if not frames:
        return []
    first = frames[0]
    return [t for t in frames if t.file_id == first.file_id and t.group_name == first.group_name]


async def special_compose(ctx: ToolContext, args: dict) -> dict:
    from ..models import SpecialComposeJob, SpecialComposeRequest, SpecialFullComposeJob, SpecialFullComposeRequest
    from ..special_compose import detect_special_materials, run_special_compose
    from ..special_compose_full import run_special_full_compose
    from ..job_store import log_operation, save_special_job

    main = _main()
    sku = str(args.get("sku") or "").strip()
    if not sku:
        return {"error": "缺少 SKU，请向用户询问货号"}
    fields = {"name": str(args.get("name") or "").strip(), "time": str(args.get("time") or "").strip()}
    route = str(args.get("route") or "auto")

    async def step(message: str):
        await ctx.emit("tool.progress", {"call_id": ctx.call_id, "message": message})

    detect = await asyncio.to_thread(detect_special_materials, sku)
    if not detect.get("has_any_material"):
        return {
            "error": detect.get("missing_message")
            or f"素材库中未找到货号「{sku}」的商品图片，已停止合成，避免输出空白图。请先核对货号是否正确，或将商品图放入素材库后再试。"
        }

    if route == "auto":
        full = bool(detect.get("has_scene"))
        found = [n for n, k in (("Banner", "banner_found"), ("Poster", "poster_found"), ("Poster1", "poster1_found")) if detect.get(k)]
        await step(f"检测素材：发现 {'、'.join(found)}，走完整线路" if full else "检测素材：未发现场景图，走普通线路")
    else:
        full = route == "full"
    try:
        group = await asyncio.to_thread(_pick_special_group, full)
    except Exception as exc:
        logger.warning("[agent2] special_compose failed to read template: %s", exc)
        return {"error": "读取模板服务失败，请稍后重试或联系管理员。"}
    if not group:
        return {"error": f"没有找到{'特殊品（完整）' if full else '特殊品'}模板"}
    req_cls, job_cls, runner = ((SpecialFullComposeRequest, SpecialFullComposeJob, run_special_full_compose) if full
                                else (SpecialComposeRequest, SpecialComposeJob, run_special_compose))
    request = req_cls(file_id=group[0].file_id, page_id=group[0].page_id, frame_ids=[t.id for t in group],
                      sku=sku, fields=fields, export_scale=2.0)
    job = job_cls(id=str(uuid.uuid4()), user_id=ctx.user["id"], request=request, created_at=time.time(),
                  source="agent2")
    with main._jobs_lock:
        main._jobs[job.id] = job
    save_special_job(job)
    log_operation(user_id=ctx.user["id"], username=ctx.user.get("username", ""), action="compose",
                  detail=f"kind=special sku={sku} source=agent2", payload=request.model_dump_json())
    await step(f"开始合成 {len(group)} 个画板")
    task = asyncio.create_task(asyncio.to_thread(runner, job))
    seen = 0
    while not task.done():
        await asyncio.sleep(1.5)
        lines = list(job.progress or [])
        for line in lines[seen:]:
            await step(str(line))
        seen = len(lines)
    await task
    if str(getattr(job.status, "value", job.status)) != "done":
        return {"error": job.error or "特殊品合成失败"}
    group_id = "grp_" + uuid.uuid4().hex[:8]
    images = []
    for i, image in enumerate(main._special_canvas_images(job)):
        local = main._resolve_public_asset_path(image.url)
        artifact = store.create_artifact(
            session_id=ctx.session_id, user_id=ctx.user["id"], kind="image", url=image.url, path=str(local or ""),
            label=image.name, group_id=group_id, group_type="set", position=i, source_tool_call_id=ctx.call_id,
            meta={"special_job_id": job.id, "download_url": image.download_url},
        )
        await ctx.emit("artifact.created", {"call_id": ctx.call_id, "artifact": {
            "id": artifact["id"], "url": image.url, "label": image.name, "group_id": group_id,
            "group_type": "set", "position": i}})
        images.append({"id": artifact["id"], "label": image.name, "url": image.url})
    warnings = [str(line) for line in (job.progress or []) if str(line).startswith("提示：")]
    out = {"flow": "特殊品（完整）" if full else "特殊品", "images": images,
           "zip_url": f"{'/special-compose-full' if full else '/special-compose'}/{job.id}/download-zip"}
    if warnings:
        out["warnings"] = warnings
    return out


# ── 注册表 ────────────────────────────────────────────────────────────────────

# ── remember ──────────────────────────────────────────────────────────────────

async def remember(ctx: ToolContext, args: dict) -> dict:
    action = str(args.get("action") or "add")
    uid = ctx.user["id"]
    if action in {"add", "update"}:
        requested = explicit_models(str(ctx.state.get("request") or ""))
        remembered = explicit_models(str(args.get("content") or ""))
        if requested and remembered and not remembered <= requested:
            return {"error": "记忆中的模型与用户本轮明确指定的模型冲突，不得保存错误偏好。请按用户原话修正。"}
    try:
        if action == "add":
            entry = memory.add_memory(uid, args.get("content"), args.get("kind") or "preference",
                                      source_session=ctx.session_id, username=str(ctx.user.get("username") or ""))
        elif action == "update":
            entry = memory.update_memory(uid, args.get("memory_id"), args.get("content"), args.get("kind") or "")
        elif action == "delete":
            memory.delete_memory(uid, args.get("memory_id"))
            return {"ok": True, "deleted": args.get("memory_id")}
        else:
            return {"error": "action 只能是 add、update、delete"}
    except memory.MemoryError as exc:
        return {"error": str(exc)}
    return {"ok": True, "memory": {"id": entry["id"], "kind": entry["kind"], "content": entry["content"]}}


def build_tools() -> dict[str, Tool]:
    from .image_ops import build_image_op_tools  # image_ops 依赖本模块，延迟导入
    from .shared_tools import build_shared_tools
    tools = [
        Tool("generate_image",
             "生成图片（文生图或参考图生图）。images 里每一项生成一张，可以各自不同的 prompt；"
             "多张一起交付的套图（详情页等）用 group_type=set，多个备选方案用 group_type=variant。"
             "reference_image_ids 填对话中出现过的图片 ID（img_ 开头），作为所有张共用的参考图；"
             "修改多张已有图时，改用每一项自己的 reference_image_ids，一张对应一张。",
             {"type": "object", "properties": {
                 "images": {"type": "array", "maxItems": MAX_IMAGES_PER_CALL, "items": {"type": "object", "properties": {
                     "prompt": {"type": "string", "description": "这张图的生图描述，以用户原话为主体"},
                     "label": {"type": "string", "description": "可选，这张图的名称，例如\"首屏主视觉\""},
                     "repair_of": {"type": "string", "description": "仅用户明确发起返修时填写本会话对应输出的img_ ID，不按序号猜测；保留其原始参考图。自检或技能不授权付费返修"},
                     "model": {"type": "string", "enum": IMAGE_MODELS,
                               "description": "可选，只用于这一张的模型；用户要用几个模型分别出图对比时，每张填一个"},
                     'plan_step_id': {'type': 'string', 'description': '执行plan_skill时必填，对应已确认计划中的单图步骤ID'},
                     "reference_image_ids": {"type": "array", "items": {"type": "string"},
                                             "description": "可选，只用于这一张的参考图；修改多张已有图时，每张填它自己的原图 ID"},
                     "reference_roles": {"type": "object", "additionalProperties": {"type": "string"},
                                         "description": "图片 ID 到用途的映射，例如身份、服装、场景、动作；多图参考时填写，程序按真实顺序生成编号说明"},
                     "no_character": {"type": "boolean",
                                      "description": "只有用户指定了人物、又明确说这张不要人物时才设为 true"}},
                     "required": ["prompt"]}},
                 "aspect_ratio": {"type": "string", "enum": ASPECT_RATIOS,
                                  "description": "2:1、1:2、21:9 在本工具中仅适用于 Seedream 5.5"},
                 "resolution": {"type": "string", "enum": RESOLUTIONS,
                                "description": "默认 1K；只有用户指定分辨率时才改。1.5K 仅适用于 Seedream 5.5；8K 仅适用于 Nano Banana 3；Seedream 5.5 支持 1K/1.5K/2K，不支持 4K/8K"},
                 "model": {"type": "string", "enum": IMAGE_MODELS,
                           "description": "可选；留空时按「用户记忆偏好 > 个人中心默认生图模型 > gpt-image-2.6」自动选择。只有用户本轮指定模型、记忆有场景条件或要生成 GIF 时才显式填写"},
                 "variant": {"type": "string", "enum": ["flare", "sunburst"],
                             "description": "gpt-image-2.6 / 2.5 的模式：flare 快速（默认），sunburst 优质；只有用户要求优质模式时才用 sunburst"},
                 "reference_image_ids": {"type": "array", "items": {"type": "string"}},
                 "group_type": {"type": "string", "enum": ["set", "variant"]}},
              "required": ["images"]},
             generate_image),
        Tool("analyze_image", "看图：理解用户上传的参考图或商品图，返回主体、外观、风格、文字等描述。",
             {"type": "object", "properties": {"image_id": {"type": "string"}, "question": {"type": "string"},
                 "reference_image_ids": {"type": "array", "maxItems": MAX_REFERENCES_PER_IMAGE,
                                         "items": {"type": "string"}, "description": "检查一致性时必须同时传入原始参考图，不能仅凭结果图断言一致"}},
              "required": ["image_id"]},
             analyze_image),
        Tool("ask_user", "向用户提一个问题并给出 2–4 个选项。在不确定用户要做哪件事、该用哪个工具或材料的用途时，"
             "主体不明确（用户没说要表现什么内容，例如只说“生成海报”）时，或缺少必需的业务信息（例如缺少 SKU）时使用；"
             "比例、风格、张数等细节用默认值，不要用来确认方向。"
             "问出图主体时，选项最后一个固定为“先随便出一张看看”；问要做哪件事时不要加这一项。"
             "已有明确执行计划时，不新增确认点；只有新歧义、能力限制或素材冲突才提问并填写reason。",
             {"type": "object", "properties": {"question": {"type": "string"},
                 'reason': {'type': 'string', 'enum': ['intent_ambiguity', 'unsupported_capability', 'new_material_conflict']},
                                               "options": {"type": "array", "items": {"type": "string"}, "maxItems": 4}},
              "required": ["question"]},
             ask_user, suspends=True),
        Tool("load_skill", "加载一个技能的完整说明（技能目录里列出的技能）。",
             {"type": "object", "properties": {"name": {"type": "string"}}, "required": ["name"]},
             load_skill),
        Tool('plan_skill', '记录已读取技能的多步骤生图流程，忠实保留步骤、依赖、核查和确认点。'
             '明确请求直接执行，不额外添加人工确认或检查；只有需求歧义、规则冲突或尚未获同意的能力限制才needs_confirmation=true。'
             '仅记录执行清单，不产生图片费用；不能用它改变原技能或已有白名单授权的返修规则。',
             {'type': 'object', 'properties': {
                 'name': {'type': 'string'}, 'scope': {'type': 'string', 'description': '交付范围，不能自行缩减或扩大'},
                 'constraints': {'type': 'string', 'description': '用户明确条件与技能关键约束，不自行增加业务规则'},
                 'needs_confirmation': {'type': 'boolean', 'description': '仅存在尚待用户决策的歧义、冲突或替代方案时true，已明确的工作false'},
                 'limitations': {'type': 'array', 'items': {'type': 'string'}, 'description': '尚未获同意的能力限制与替代方案；已接受的限制写入constraints，不重复询问'},
                 'delivery_note': {'type': 'string', 'description': '实际交付说明及已同意的省略项，不编造完成状态'},
                 'reference_image_ids': {'type': 'array', 'items': {'type': 'string'}},
                 'replace_step_ids': {'type': 'array', 'items': {'type': 'string'}, 'description': '仅在用户提出返修时列出原计划需重做的步骤；依赖它的已生成图也需重做，重做前重新确认，不自动付费'},
                 'steps': {'type': 'array', 'minItems': 1, 'items': {'type': 'object', 'properties': {
                     'id': {'type': 'string'}, 'label': {'type': 'string'},
                     'aspect_ratio': {'type': 'string', 'enum': [r for r in ASPECT_RATIOS if r != 'auto']},
                     'depends_on': {'type': 'array', 'items': {'type': 'string'}},
                     'confirm': {'type': 'boolean', 'description': '只有技能或用户要求本节点人工确认才true，不得自行增加'},
                     'inspect': {'type': 'boolean', 'description': '只有技能或用户要求本节点做只读核查才true，不得自行增加'}},
                     'required': ['id', 'label', 'aspect_ratio', 'depends_on', 'confirm', 'inspect']}},
             }, 'required': ['name', 'scope', 'constraints', 'needs_confirmation', 'reference_image_ids', 'steps']}, skill_plan.declare),
        Tool("read_skill_file", "读取技能目录里的参考文件，例如 references/xxx.md。",
             {"type": "object", "properties": {"name": {"type": "string"}, "path": {"type": "string"}},
              "required": ["name", "path"]},
             read_skill_file),
        Tool("run_skill_script",
             "运行白名单技能声明过的脚本（加载技能后会说明这个技能允许运行哪些脚本）。"
             "参数逐个放进 args，不要写 python 和脚本路径；返回脚本的输出。不在白名单里的技能会返回错误。"
             f"支持图片输出的拼版/合成脚本可在 args 中传 img_xxx 或 {{image:img_xxx}}，输出路径写 {OUTPUT_FILE_PLACEHOLDER}。",
             {"type": "object", "properties": {
                 "name": {"type": "string", "description": "技能名"},
                 "script": {"type": "string", "description": "技能目录里的脚本相对路径，例如 scripts/query_action_packs.py"},
                 "args": {"type": "array", "items": {"type": "string"},
                          "description": f"命令行参数，逐个拆开；图片输出脚本可直接传 img_xxx 或 {{image:img_xxx}}，输出路径写 {OUTPUT_FILE_PLACEHOLDER}"},
                 "input_text": {"type": "string",
                                "description": f"可选，要作为文件传给脚本的内容（例如最终提示词）；args 里对应位置写 {INPUT_FILE_PLACEHOLDER}"},
                 "output_label": {"type": "string",
                                  "description": "可选，图片输出脚本生成成品图的中文展示名，例如\"小葵 A 版模卡总览\""}},
              "required": ["name", "script"]},
             run_skill_script),
        Tool("use_skill_image",
             "把技能目录里的图片（例如动作参考图、示例图）登记成图片 ID，之后可以作为 generate_image 的参考图，"
             "或用 analyze_image 查看。只登记，不会显示给用户，也不放进画布。",
             {"type": "object", "properties": {
                 "name": {"type": "string", "description": "技能名"},
                 "paths": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_SKILL_IMAGES_PER_CALL,
                           "description": "技能目录里的图片相对路径，例如 assets/xxx/0007.jpg"},
                 "purpose": {"type": "string", "enum": ["reference", "inspect"],
                             "description": "默认 reference（用于生图参考）；仅用 analyze_image 查看样张/版式且不传入生图时传 inspect"}},
              "required": ["name", "paths"]},
             use_skill_image),
        Tool("remember",
             "管理用户的长期记忆（跨会话生效）。add 新增；update 修改已有的一条（填 memory_id）；"
             "delete 删除（填 memory_id）。只记长期偏好和用户提供的店铺、商品信息，不记一次性的需求。",
             {"type": "object", "properties": {
                 "action": {"type": "string", "enum": ["add", "update", "delete"]},
                 "content": {"type": "string", "description": "一句话，不超过 200 字，例如\"主色偏好橙色\""},
                 "kind": {"type": "string", "enum": ["preference", "fact"],
                          "description": "preference 偏好；fact 用户提供的店铺、商品信息"},
                 "memory_id": {"type": "string", "description": "update / delete 时填，m_ 开头"}},
              "required": ["action"]},
             remember),
        Tool("special_compose",
             "平台原生功能：特殊品合成。用户说\"做一个特殊品 SKU，文案，时间\"或类似意思时直接调用。"
             "工具会自动检测素材、选择普通或完整线路、找到模板并合成，返回一组图片（套图）。",
             {"type": "object", "properties": {
                 "sku": {"type": "string", "description": "货号"},
                 "name": {"type": "string", "description": "文案（商品名称等）"},
                 "time": {"type": "string", "description": "时间文案，例如\"3月28日 10点发售\"，没有就留空"},
                 "route": {"type": "string", "enum": ["auto", "normal", "full"], "description": "默认 auto"}},
              "required": ["sku"]},
             special_compose),
    ] + build_image_op_tools() + build_shared_tools()
    return {t.name: t for t in tools}
