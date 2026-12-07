"""Deterministic Reference & Prompt Compiler for Agent v3.

Silently guarantees:
1. Ownership & session isolation of every referenced artifact.
2. Deduplication by merging roles (never drops another product via duplicate IDs).
3. Automatic character-card inclusion unless explicitly excluded.
4. Deterministic final send order + unified prompt placeholder compilation ({{img_xxx}} / @1 -> 参考图N).
5. Automatic pose reference background isolation when paired with a target scene or marked isolate_pose.
6. Immutable ArtifactVersionRecord lineage for repairs (copies parent requirements + appends only current turn).
"""
from __future__ import annotations

import asyncio
import copy
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from ..agent2.reference_isolation import isolate_action
from . import gates, store
from .state import ArtifactVersionRecord, ReferenceSpec, SessionWorkspace

_ROLE_LABELS: dict[str, str] = {
    "identity": "人物身份与面部特征参考",
    "product": "商品外观与细节参考",
    "scene": "目标场景、环境与光影参考",
    "pose": "人物动作、姿态、表情与构图参考",
    "lighting": "仅参考光影与色调（非人物身份）",
    "style": "仅参考视觉风格与质感（非人物身份）",
    "edit_base": "待修改原图（保留未要求改动的部分）",
    "other": "综合参考",
}

_IMG_PLACEHOLDER_RE = re.compile(r"\{\{\s*(img_[a-zA-Z0-9_]+)\s*\}\}")
_UPLOAD_ALIAS_RE = re.compile(r"(?:@\s*(?:图片|图)?|图片)\s*([1-9][0-9]*)(?![0-9])")


@dataclass
class CompiledImageTask:
    index: int
    label: str
    written_prompt: str
    compiled_prompt: str
    model: str
    aspect_ratio: str
    resolution: str
    variant: str
    ref_ids: list[str]
    ref_bytes: list[tuple[bytes, str]]
    compiled_roles: list[dict[str, Any]]
    isolated_ref_ids: list[str] = field(default_factory=list)
    repair_of: str | None = None
    root_id: str | None = None
    plan_step_id: str | None = None
    user_requirements: list[str] = field(default_factory=list)


@dataclass
class CompileError(Exception):
    """Structured error returned to LLM as ModelRetry (never leaked directly as raw crash)."""
    message: str
    capability_issue: bool = False


def read_artifact_bytes(artifact: dict[str, Any]) -> tuple[bytes, str]:
    path = Path(str(artifact.get("path") or ""))
    if not path.is_file():
        raise CompileError(f"参考图 {artifact.get('id')} 的文件已不存在，请重新上传。")
    name = artifact.get("label") or path.name
    if "." not in Path(name).name:
        name = path.name
    return path.read_bytes(), name


def _merge_references(specs: list[ReferenceSpec | dict[str, Any]]) -> list[ReferenceSpec]:
    """Deduplicate by artifact_id while preserving order and merging role notes."""
    merged: dict[str, ReferenceSpec] = {}
    order: list[str] = []
    for raw_spec in specs:
        spec = raw_spec if isinstance(raw_spec, ReferenceSpec) else ReferenceSpec.model_validate(raw_spec)
        aid = spec.artifact_id.strip()
        if not aid:
            continue
        if aid not in merged:
            merged[aid] = spec.model_copy(update={"artifact_id": aid})
            order.append(aid)
        else:
            existing = merged[aid]
            notes = [n for n in (existing.note, spec.note) if n and n.strip()]
            merged[aid] = existing.model_copy(
                update={
                    "note": "；".join(dict.fromkeys(notes)),
                    "isolate_pose": existing.isolate_pose or spec.isolate_pose,
                }
            )
    return [merged[aid] for aid in order]


def _compile_prompt_placeholders(
    prompt: str,
    ordered_ids: list[str],
    upload_ids: list[str],
) -> str:
    """Deterministically rewrite {{img_xxx}} and @1/@图片1 into actual 1-based send order."""
    id_to_pos = {aid: i + 1 for i, aid in enumerate(ordered_ids)}

    def _replace_id(match: re.Match[str]) -> str:
        aid = match.group(1)
        pos = id_to_pos.get(aid)
        return f"参考图{pos}" if pos else match.group(0)

    out = _IMG_PLACEHOLDER_RE.sub(_replace_id, prompt)

    if upload_ids:
        def _replace_upload(match: re.Match[str]) -> str:
            idx = int(match.group(1)) - 1
            if 0 <= idx < len(upload_ids):
                aid = upload_ids[idx]
                pos = id_to_pos.get(aid)
                if pos:
                    return f"参考图{pos}"
            return match.group(0)

        out = _UPLOAD_ALIAS_RE.sub(_replace_upload, out)

    return out


async def compile_image_tasks(
    *,
    user_id: str,
    session_id: str,
    turn_id: str,
    user_turn_text: str,
    workspace: SessionWorkspace,
    raw_items: list[dict[str, Any]],
    shared_references: list[ReferenceSpec],
    batch_model: str | None,
    batch_aspect_ratio: str,
    batch_resolution: str,
    batch_variant: str,
    turn_characters: list[dict[str, Any]],
    pose_cache: dict[str, bytes] | None = None,
) -> list[CompiledImageTask]:
    """Compile LLM image task specs into deterministic, verified payloads ready for execution."""
    if not raw_items:
        raise CompileError("images 不能为空，至少需要 1 项生图描述。")
    if len(raw_items) > gates.MAX_IMAGES_PER_CALL:
        raise CompileError(f"单次最多提交 {gates.MAX_IMAGES_PER_CALL} 张，请分批调用。")

    default_model, forbidden_models = gates.resolve_user_model_policy(user_id)
    normalized_batch_model = gates.normalize_model(batch_model)
    char_artifact_ids = [
        rid for person in (turn_characters or []) for rid in (person.get("artifact_ids") or [])
    ]
    pose_cache = pose_cache if pose_cache is not None else {}

    compiled_list: list[CompiledImageTask] = []

    for index, item in enumerate(raw_items):
        written_prompt = str(item.get("prompt") or "").strip()
        if not written_prompt:
            raise CompileError(f"第 {index + 1} 张图的 prompt 不能为空。")

        # 1. Resolve model
        item_model = gates.normalize_model(item.get("model")) or normalized_batch_model or default_model
        if not item_model:
            avail = [m for m in gates.IMAGE_MODELS if m not in forbidden_models]
            raise CompileError(
                f"用户记忆禁用了默认模型，请显式指定一个可用模型（可选：{', '.join(avail)}）或先询问用户。"
            )

        ratio = str(item.get("aspect_ratio") or batch_aspect_ratio or "auto").strip()
        resolution = str(item.get("resolution") or batch_resolution or "1K").strip().upper()
        variant = "sunburst" if (item.get("variant") or batch_variant) == "sunburst" else "flare"

        # 2. Shared references apply to every item; item references are additive.
        # Keep shared order first. _merge_references below preserves the first
        # role for duplicate IDs and combines notes / isolate_pose flags.
        item_refs: list[ReferenceSpec] = list(shared_references) + [
            r if isinstance(r, ReferenceSpec) else ReferenceSpec.model_validate(r)
            for r in (item.get("references") or [])
        ]
        # Support legacy plain reference_image_ids if model passes them
        for plain_id in item.get("reference_image_ids") or []:
            if not any(r.artifact_id == plain_id for r in item_refs):
                item_refs.append(ReferenceSpec(artifact_id=str(plain_id), role="other"))

        # Handle repair_of lineage
        repair_of = str(item.get("repair_of") or "").strip() or None
        root_id: str | None = None
        requirements: list[str] = [user_turn_text] if user_turn_text.strip() else []
        if repair_of:
            parent_art = store.get_artifact(repair_of, user_id, session_id=session_id)
            if not parent_art:
                raise CompileError(f"repair_of={repair_of} 不是本会话的有效图片 ID，请检查后重试。")
            parent_ver = workspace.versions.get(repair_of)
            root_id = (parent_ver.root_id if parent_ver else None) or parent_art.get("root_id") or repair_of
            if parent_ver:
                # Deep-copy parent requirements and append only current turn's amendment (never mutate parent!)
                inherited = copy.deepcopy(parent_ver.user_requirements)
                if user_turn_text.strip() and (not inherited or inherited[-1] != user_turn_text.strip()):
                    inherited.append(user_turn_text.strip())
                requirements = inherited
            # Ensure the image being edited is included if model forgot to add it
            if not any(r.artifact_id == repair_of for r in item_refs):
                item_refs.insert(0, ReferenceSpec(artifact_id=repair_of, role="edit_base", note="待局部返修的原图"))

        # Ensure character cards are included unless no_character=True
        if char_artifact_ids and not item.get("no_character"):
            existing_ids = {r.artifact_id for r in item_refs}
            for cid in char_artifact_ids:
                if cid not in existing_ids:
                    item_refs.append(ReferenceSpec(artifact_id=cid, role="identity", note="本轮指定人物角色卡"))

        merged_refs = _merge_references(item_refs)

        # 3. Validate model physical capability
        cap_err = gates.validate_model_capability(
            item_model,
            aspect_ratio=ratio,
            resolution=resolution,
            ref_count=len(merged_refs),
        )
        if cap_err:
            raise CompileError(cap_err, capability_issue=True)

        # 4. Validate ownership & load bytes; apply pose isolation where needed
        has_scene_ref = any(r.role == "scene" for r in merged_refs)
        ref_ids: list[str] = []
        ref_bytes: list[tuple[bytes, str]] = []
        compiled_roles: list[dict[str, Any]] = []
        isolated_ids: list[str] = []

        for spec in merged_refs:
            art = store.get_artifact(spec.artifact_id, user_id, session_id=session_id)
            if not art or art.get("kind") in {"file", "table"}:
                raise CompileError(
                    f"参考图 {spec.artifact_id} 不存在、非图片或不属于本会话，请只使用工作区列表中的真实图片 ID。"
                )
            raw_data, raw_name = read_artifact_bytes(art)
            should_isolate = spec.isolate_pose or (
                spec.role == "pose" and (art.get("kind") == "skill_ref" or has_scene_ref)
            )
            if should_isolate:
                if spec.artifact_id not in pose_cache:
                    try:
                        pose_cache[spec.artifact_id] = await asyncio.to_thread(isolate_action, raw_data)
                    except Exception:
                        # If foreground cannot be reliably isolated, fall back gracefully to original
                        pose_cache[spec.artifact_id] = raw_data
                if pose_cache[spec.artifact_id] != raw_data:
                    raw_data = pose_cache[spec.artifact_id]
                    raw_name = f"pose_{len(ref_ids) + 1}_isolated.png"
                    isolated_ids.append(spec.artifact_id)

            ref_ids.append(spec.artifact_id)
            ref_bytes.append((raw_data, raw_name))
            role_desc = _ROLE_LABELS.get(spec.role, spec.role)
            if spec.note:
                role_desc = f"{role_desc}：{spec.note}"
            compiled_roles.append({
                "position": len(ref_ids),
                "artifact_id": spec.artifact_id,
                "role": spec.role,
                "note": spec.note,
                "description": role_desc,
                "isolated": spec.artifact_id in isolated_ids,
            })

        # 5. Compile prompt placeholders into exact 1-based send order + structured role table
        compiled_prompt = _compile_prompt_placeholders(written_prompt, ref_ids, workspace.latest_upload_ids)
        if isolated_ids:
            compiled_prompt += (
                "\n动作参考已自动去除原背景并保留原画幅，中性灰底仅用于隔离，不是目标背景；"
                "环境、地面与光影严格来自场景参考图。"
            )
        if compiled_roles:
            role_lines = "\n".join(
                f"参考图{r['position']}：{r['description']}" for r in compiled_roles
            )
            compiled_prompt += f"\n\n参考图职责（按实际发送顺序）：\n{role_lines}"

        # Append active workflow constraints if executing a workflow step
        plan_step_id = str(item.get("plan_step_id") or "").strip() or None
        if plan_step_id and workspace.active_workflow:
            compiled_prompt += f"\n执行约束：{workspace.active_workflow.constraints}"

        compiled_list.append(
            CompiledImageTask(
                index=index,
                label=str(item.get("label") or "").strip(),
                written_prompt=written_prompt,
                compiled_prompt=compiled_prompt,
                model=item_model,
                aspect_ratio=ratio,
                resolution=resolution,
                variant=variant,
                ref_ids=ref_ids,
                ref_bytes=ref_bytes,
                compiled_roles=compiled_roles,
                isolated_ref_ids=isolated_ids,
                repair_of=repair_of,
                root_id=root_id,
                plan_step_id=plan_step_id,
                user_requirements=requirements,
            )
        )

    return compiled_list
