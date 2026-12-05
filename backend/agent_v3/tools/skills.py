"""Generic skill tools for Agent v3 (zero per-skill hardcoding in core engine).

Supports: load_skill, read_skill_file, run_skill_script (whitelisted), use_skill_image, plan_workflow.
"""
from __future__ import annotations

import asyncio
import re
import time
import uuid
from pathlib import Path, PurePosixPath
from typing import Any, Literal
from urllib.parse import quote

from pydantic import BaseModel, Field
from pydantic_ai import Agent, ModelRetry, RunContext

from ...agent_skill_loader import (
    SKILL_CONTEXT_MAX_CHARS,
    AgentSkill,
    build_skill_context,
    load_agent_skill,
    load_reference_text,
)
from ...ai_image import _safe_user_id
from ...config import settings
from ...skill_whitelist import (
    INPUT_FILE_PLACEHOLDER,
    OUTPUT_FILE_PLACEHOLDER,
    allowed_scripts,
    image_output_scripts,
    run_skill_script as _exec_whitelisted_script,
    whitelist_entry,
)
from .. import gates, receipts, store
from ..runtime import WorkspaceDeps
from ..state import WorkflowPlanState, WorkflowStepState

IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg", ".webp"}
MAX_SKILL_IMAGES_PER_CALL = 12
_IMAGE_ARG_RE = re.compile(r"^\{image:([^}]+)\}$")
_BARE_IMG_ID_RE = re.compile(r"^img_[A-Za-z0-9_-]+$")


def _user_skill_dir(user: dict[str, Any]):
    from ... import main
    return main._user_skill_dir(user)


def _load_skill_or_retry(deps: WorkspaceDeps, name: str) -> AgentSkill:
    # Enforce opt-out preference unless user explicitly selected this skill or it is already active
    if (
        gates.user_opt_out_auto_skills(deps.user_id)
        and deps.selected_skill != name
        and name not in deps.workspace.loaded_skills
        and f"@{name}".lower() not in deps.user_turn_text.lower()
        and name.lower() not in deps.user_turn_text.lower()
    ):
        raise ModelRetry(
            "用户长期记忆已禁用自动调用技能。请直接使用普通工具完成用户需求，不要加载技能。"
        )
    skill = load_agent_skill(
        settings.agent_skill_paths,
        settings.root_dir,
        name.strip(),
        _user_skill_dir(deps.user),
        include_hidden=deps.is_admin,
    )
    if not skill:
        raise ModelRetry(f"找不到技能 '{name}'，请只使用系统提示词中列出的可用技能。")
    return skill


def _nearby_skill_images(root: Path, target: Path, limit: int = 20) -> list[str]:
    folder = target if target.is_dir() else target.parent
    while not folder.is_dir() and folder != root:
        folder = folder.parent
    if not folder.is_relative_to(root):
        folder = root
    found = sorted(p for p in folder.rglob("*") if p.suffix.lower() in IMAGE_SUFFIXES and p.is_file())
    return [p.relative_to(root).as_posix() for p in found[:limit]]


def _resolve_script_images(
    deps: WorkspaceDeps,
    raw_args: list[str],
    *,
    allow_bare_ids: bool,
) -> tuple[dict[str, Path], str | None]:
    resolved: dict[str, Path] = {}
    for token in raw_args:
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
            art = store.get_artifact(img_id, deps.user_id, session_id=deps.session_id)
            if not art:
                return {}, f"找不到图片 {img_id}，请使用本会话的真实图片 ID。"
            path = Path(str(art.get("path") or ""))
            if not path.is_file():
                return {}, f"图片 {img_id} 的文件已不存在。"
            resolved[cand] = path
    return resolved, None


class WorkflowStepInput(BaseModel):
    id: str = Field(description="唯一步骤 ID，如 step_1")
    label: str = Field(description="步骤中文交付名")
    aspect_ratio: str = Field(description="明确支持的画幅比例（非 auto）")
    depends_on: list[str] = Field(default_factory=list, description="前置依赖的步骤 ID")
    confirm: bool = Field(default=False, description="仅技能或用户明确要求该步骤人工确认时为 true")
    inspect: bool = Field(default=False, description="仅技能或用户明确要求该步骤只读验收时为 true")


def register(agent: Agent[WorkspaceDeps, object]) -> None:
    @agent.tool
    async def load_skill(ctx: RunContext[WorkspaceDeps], name: str) -> dict[str, Any]:
        """加载一个技能的完整说明（技能目录中列出的名称）。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"sk_{uuid.uuid4().hex[:10]}"
        skill = _load_skill_or_retry(deps, name)

        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "load_skill", "args": {"name": skill.name}})
        started = time.monotonic()

        scripts = allowed_scripts(skill)
        img_scripts = image_output_scripts(skill)
        note_lines = [
            "\n# 平台执行提示",
            "- 按技能流程执行，但绝不自动循环付费返修；发现偏差先向用户反馈。",
        ]
        if scripts:
            note_lines.append(f"- 白名单允许运行的脚本：{', '.join(scripts)}（使用 run_skill_script）")
        if img_scripts:
            note_lines.append(
                f"- 图片拼版/合成输出脚本：{', '.join(img_scripts)}（args 中可直接传 img_xxx 或 {{image:img_xxx}}，输出路径填 {OUTPUT_FILE_PLACEHOLDER}）"
            )

        deps.workspace.loaded_skills[skill.name] = {"scripts": scripts, "image_scripts": img_scripts}
        store.save_session_state(deps.session_id, workspace_json=deps.workspace.to_json())

        await deps.bus.emit_ui(
            "tool.finished",
            {"call_id": call_id, "tool": "load_skill", "ok": True, "result": {"name": skill.name}, "duration_ms": int((time.monotonic() - started) * 1000)},
        )
        return {
            "name": skill.name,
            "content": build_skill_context(skill) + "\n".join(note_lines),
            "references": skill.references,
            "allowed_scripts": scripts,
        }

    @agent.tool
    async def read_skill_file(ctx: RunContext[WorkspaceDeps], name: str, path: str) -> dict[str, Any]:
        """读取技能目录中的参考文件（例如 references/xxx.md）。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"skf_{uuid.uuid4().hex[:10]}"
        skill = _load_skill_or_retry(deps, name)
        text = load_reference_text(skill, path)
        if text is None:
            raise ModelRetry(f"文件 {path} 不存在或不在技能 {skill.name} 目录内。")
        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "read_skill_file", "args": {"name": skill.name}})
        await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "read_skill_file", "ok": True, "result": {"name": skill.name}, "duration_ms": 1})
        return {"path": path, "content": text[:SKILL_CONTEXT_MAX_CHARS]}

    @agent.tool
    async def use_skill_image(
        ctx: RunContext[WorkspaceDeps],
        name: str,
        paths: list[str],
        purpose: Literal["reference", "inspect"] = "reference",
    ) -> dict[str, Any]:
        """把技能目录里的图片登记为会话图片 ID（供参考图或看图使用，不展示到画布）。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"ski_{uuid.uuid4().hex[:10]}"
        skill = _load_skill_or_retry(deps, name)
        root = skill.source_path.resolve()
        inspect_only = purpose == "inspect"

        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "use_skill_image", "args": {"name": skill.name, "paths": [""] * len(paths[:MAX_SKILL_IMAGES_PER_CALL])}})
        started = time.monotonic()
        images, errors = [], []
        for raw_rel in paths[:MAX_SKILL_IMAGES_PER_CALL]:
            rel = str(raw_rel or "").strip().lstrip("/")
            src = (root / rel).resolve()
            if not rel or not src.is_relative_to(root) or src.suffix.lower() not in IMAGE_SUFFIXES or not src.is_file():
                errors.append({"path": rel, "error": "不是技能目录内的有效图片", "nearby": _nearby_skill_images(root, src)})
                continue
            fname = f"{uuid.uuid4().hex}{src.suffix.lower()}"
            out = settings.output_path / "ai-images" / deps.user_id / "skill-refs" / fname
            out.parent.mkdir(parents=True, exist_ok=True)
            await asyncio.to_thread(out.write_bytes, await asyncio.to_thread(src.read_bytes))
            art = store.create_artifact(
                session_id=deps.session_id,
                user_id=deps.user_id,
                kind="skill_inspect" if inspect_only else "skill_ref",
                url=f"/ai-images/{quote(deps.user_id)}/skill-refs/{fname}",
                path=str(out),
                label=f"{skill.name} {rel}",
                source_tool_call_id=call_id,
                meta={"operation": "skill_inspect" if inspect_only else "skill_ref", "skill": skill.name, "path": rel, "purpose": purpose},
            )
            images.append({"id": art["id"], "path": rel})
            if not inspect_only:
                deps.workspace.skill_ref_ids.append(art["id"])

        store.save_session_state(deps.session_id, workspace_json=deps.workspace.to_json())
        await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "use_skill_image", "ok": True, "result": {"name": skill.name}, "duration_ms": int((time.monotonic() - started) * 1000)})
        return {"images": images, "failed": errors}

    @agent.tool
    async def run_skill_script(
        ctx: RunContext[WorkspaceDeps],
        name: str,
        script: str,
        args: list[str] | None = None,
        input_text: str | None = None,
        output_label: str = "",
    ) -> dict[str, Any]:
        """运行白名单系统技能声明的脚本（如查询脚本或拼版脚本）。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"sks_{uuid.uuid4().hex[:10]}"
        skill = _load_skill_or_retry(deps, name)
        if whitelist_entry(skill) is None:
            raise ModelRetry(f"技能 {skill.name} 不在脚本白名单中，不能运行脚本。")

        clean_args = [str(a) for a in (args or [])]
        rel = PurePosixPath(script.strip().lstrip("/").replace("\\", "/")).as_posix()
        is_image_output = rel in image_output_scripts(skill)

        image_paths, img_err = _resolve_script_images(deps, clean_args, allow_bare_ids=is_image_output)
        if img_err:
            raise ModelRetry(img_err)

        job_id = ""
        output_path: Path | None = None
        safe_uid = _safe_user_id(deps.user_id)
        if is_image_output:
            job_id = uuid.uuid4().hex
            output_path = settings.output_path / "ai-images" / safe_uid / "skill-outputs" / f"{job_id}.png"

        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "run_skill_script", "args": {"name": skill.name}})
        started = time.monotonic()

        result = await asyncio.to_thread(
            _exec_whitelisted_script,
            skill,
            rel,
            clean_args,
            input_text,
            image_paths=image_paths or None,
            output_path=output_path,
        )
        out_file_str = result.pop("output_file", None) if isinstance(result, dict) else None
        ui_result: dict[str, Any] = {"name": skill.name}
        if out_file_str and output_path is not None:
            out_file = Path(out_file_str)
            if out_file.is_file():
                url = f"/ai-images/{quote(safe_uid)}/skill-outputs/{quote(out_file.name)}"
                label = output_label.strip() or f"{skill.name} 拼版"
                registered = store.register_job_artifact(
                    job_id,
                    deps.turn_id,
                    lambda a: {"call_id": call_id, "recovered": False, "artifact": receipts._public_artifact(a)},
                    session_id=deps.session_id,
                    user_id=deps.user_id,
                    url=url,
                    path=str(out_file),
                    label=label,
                    source_tool_call_id=call_id,
                    meta={"operation": "skill_script", "skill": skill.name, "script": rel},
                )
                assert registered is not None
                artifact, event = registered
                await deps.bus.publish_persisted_ui(event)
                result["images"] = [{"id": artifact["id"], "url": url, "label": label}]
                ui_result["images"] = result["images"]

        ok = not bool(isinstance(result, dict) and result.get("error"))
        await deps.bus.emit_trace("run_skill_script.result", {"call_id": call_id, "skill": skill.name, "script": rel, "ok": ok})
        await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "run_skill_script", "ok": ok, "result": ui_result, "duration_ms": int((time.monotonic() - started) * 1000)})
        return result

    @agent.tool
    async def plan_workflow(
        ctx: RunContext[WorkspaceDeps],
        skill: str,
        scope: str,
        constraints: str,
        steps: list[WorkflowStepInput],
        reference_image_ids: list[str] | None = None,
        delivery_note: str = "",
    ) -> dict[str, Any]:
        """登记多步骤套图或技能流程的通用执行计划（记录步骤、依赖和进度，支持断点续接）。"""
        deps = ctx.deps
        if not steps:
            raise ModelRetry("计划必须至少包含一个步骤。")
        seen: set[str] = set()
        step_states: list[WorkflowStepState] = []
        for s in steps:
            if s.id in seen:
                raise ModelRetry(f"步骤 ID {s.id} 重复。")
            if any(dep not in seen for dep in s.depends_on):
                raise ModelRetry(f"步骤 {s.id} 的依赖必须引用更早的步骤。")
            if s.aspect_ratio not in gates.ALL_ASPECT_RATIOS or s.aspect_ratio == "auto":
                raise ModelRetry(f"步骤 {s.id} 必须指定明确支持的比例（不能是 auto）。")
            seen.add(s.id)
            step_states.append(
                WorkflowStepState(
                    id=s.id,
                    label=s.label,
                    aspect_ratio=s.aspect_ratio,
                    depends_on=list(s.depends_on),
                    confirm=s.confirm,
                    inspect=s.inspect,
                )
            )
        wf = WorkflowPlanState(
            id=uuid.uuid4().hex,
            skill=skill,
            scope=scope,
            constraints=constraints,
            reference_image_ids=list(dict.fromkeys(reference_image_ids or [])),
            steps=step_states,
            delivery_note=delivery_note,
        )
        deps.workspace.active_workflow = wf
        store.save_session_state(deps.session_id, workspace_json=deps.workspace.to_json())
        await deps.bus.emit_trace("workflow.planned", wf.model_dump())
        return {"workflow_id": wf.id, "steps_count": len(wf.steps), "summary": f"已登记 {len(wf.steps)} 步计划：{scope}"}
