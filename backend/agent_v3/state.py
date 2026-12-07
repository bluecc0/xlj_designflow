"""Lightweight persistent SessionWorkspace & structured models for Agent v3.

Design philosophy:
- Persist concrete facts (artifacts, version lineage, active workflow DAG, structured pending options),
  NOT Chinese natural-language regex state flags.
- Render compact dynamic workspace context so the LLM always sees exact img_xxx IDs, upload order,
  last-batch indices, and active defaults without a 30KB static prompt.
"""
from __future__ import annotations

import json
from typing import Any, Literal

from pydantic import BaseModel, Field


ReferenceRole = Literal[
    "identity",
    "product",
    "scene",
    "pose",
    "lighting",
    "style",
    "edit_base",
    "other",
]


class ReferenceSpec(BaseModel):
    artifact_id: str = Field(description="会话中已存在的图片 ID（img_ 开头）")
    role: ReferenceRole = Field(default="other", description="这张参考图的明确职责")
    note: str = Field(default="", description="补充用途说明，例如'蓝色羽绒马甲'或'只取暖色光影'")
    isolate_pose: bool = Field(
        default=False,
        description="动作参考图是否需要自动去背隔离原场景（避免动作图背景污染目标场景）",
    )


class QuestionOption(BaseModel):
    label: str = Field(description="展示给用户点击的简洁中文选项")
    choice_id: str = Field(default="", description="结构化选项 ID（可选）")
    artifact_id: str | None = Field(default=None, description="若该选项对应某张具体图片，填其真实 img_ ID")
    action_patch: dict[str, Any] = Field(default_factory=dict, description="点击后携带的结构化参数补丁")


class ArtifactVersionRecord(BaseModel):
    artifact_id: str
    root_id: str
    parent_id: str | None = None
    turn_id: str = ""
    label: str = ""
    model: str = ""
    aspect_ratio: str = "auto"
    resolution: str = "1K"
    compiled_prompt: str = ""
    compiled_references: list[dict[str, Any]] = Field(default_factory=list)
    user_requirements: list[str] = Field(default_factory=list)
    inspections: list[dict[str, Any]] = Field(default_factory=list)


class WorkflowStepState(BaseModel):
    id: str
    label: str
    aspect_ratio: str
    depends_on: list[str] = Field(default_factory=list)
    confirm: bool = False
    inspect: bool = False
    status: Literal["pending", "reserved", "done", "confirmed"] = "pending"
    artifact_id: str | None = None


class WorkflowPlanState(BaseModel):
    id: str
    skill: str
    scope: str
    constraints: str
    reference_image_ids: list[str] = Field(default_factory=list)
    steps: list[WorkflowStepState] = Field(default_factory=list)
    approved: bool = True
    paused: bool = False
    delivery_note: str = ""

    def is_complete(self) -> bool:
        return bool(self.steps) and all(s.status in {"done", "confirmed"} for s in self.steps)


class PendingQuestionState(BaseModel):
    call_id: str
    question: str
    options: list[QuestionOption] = Field(default_factory=list)
    kind: Literal["clarify", "select_target", "capability_consent", "workflow_confirm"] = "clarify"
    candidate_artifact_ids: list[str] = Field(default_factory=list)
    context_note: str = ""


class SessionWorkspace(BaseModel):
    """Per-session durable working memory (stored as JSON in agent3_sessions.workspace_json)."""

    last_batch_ids: list[str] = Field(default_factory=list)
    latest_upload_ids: list[str] = Field(default_factory=list)
    versions: dict[str, ArtifactVersionRecord] = Field(default_factory=dict)
    active_workflow: WorkflowPlanState | None = None
    loaded_skills: dict[str, dict[str, Any]] = Field(default_factory=dict)
    skill_ref_ids: list[str] = Field(default_factory=list)
    turn_clarifications: dict[str, int] = Field(default_factory=dict)

    @classmethod
    def from_json(cls, raw: str | None) -> "SessionWorkspace":
        if not raw:
            return cls()
        try:
            data = json.loads(raw)
            return cls.model_validate(data if isinstance(data, dict) else {})
        except Exception:
            return cls()

    def to_json(self) -> str:
        return self.model_dump_json()

    def record_version(self, record: ArtifactVersionRecord) -> None:
        self.versions[record.artifact_id] = record

    def record_inspection(self, artifact_id: str, inspection: dict[str, Any]) -> None:
        rec = self.versions.get(artifact_id)
        if rec is not None:
            rec.inspections.append(inspection)

    def clarification_count(self, turn_id: str) -> int:
        return int(self.turn_clarifications.get(turn_id, 0))

    def increment_clarification(self, turn_id: str) -> int:
        count = self.clarification_count(turn_id) + 1
        self.turn_clarifications[turn_id] = count
        return count


def render_workspace_context(
    workspace: SessionWorkspace,
    artifacts: list[dict[str, Any]],
    *,
    resolved_default_model: str | None,
    forbidden_models: set[str],
    turn_characters: list[dict[str, Any]] | None = None,
    turn_uploads: list[dict[str, Any]] | None = None,
    selected_skill: str = "",
    clarifications_used: int = 0,
) -> str:
    """Build a concise, factual dynamic context block injected on every LLM call."""
    lines: list[str] = ["## 当前工作区事实（系统实时注入）"]

    # 1. Active model policy
    if resolved_default_model:
        lines.append(f"- 当前默认生图模型：{resolved_default_model}（留空 model 时自动使用）")
    else:
        lines.append("- 当前无可用默认生图模型（用户记忆禁用了默认模型，请显式指定未禁用模型或询问）")
    if forbidden_models:
        lines.append(f"- 用户记忆已禁用模型：{', '.join(sorted(forbidden_models))}（除非本轮明确指定，否则不要使用）")

    # 2. Clarification budget reminder
    if clarifications_used > 0:
        lines.append(
            "- 本轮已完成过一次澄清询问：缺失的创作细节请直接按专业判断合理补全并执行，不要再次追问"
            "（真实能力限制、安全或权限问题除外）。"
        )

    # 3. Current turn uploads (authoritative @1/@2 numbering)
    uploads = [u for u in (turn_uploads or []) if u.get("kind") != "table"]
    tables = [u for u in (turn_uploads or []) if u.get("kind") == "table"]
    if uploads:
        mapping = "；".join(f"@图片{i} = {u['id']}" + (f"（{u['label']}）" if u.get("label") else "") for i, u in enumerate(uploads, 1))
        lines.append(f"- 本轮上传图片固定编号（按上传顺序，无需看图核对编号）：{mapping}")
    if tables:
        t_str = "、".join(f"{t['id']}（{t.get('label') or '表格'}）" for t in tables)
        lines.append(f"- 本轮上传表格：{t_str}")

    # 4. Character cards
    if turn_characters:
        parts = []
        for c in turn_characters:
            ids = "、".join(c.get("artifact_ids") or [])
            parts.append(f"{c.get('name', '人物')}（IDs: {ids}；{c.get('description') or ''}）")
        lines.append("- 本轮指定人物角色卡（生成人物图时务必带上对应 ID，除非某张明确不要人物）：" + "；".join(parts))

    # 5. Selected skill
    if selected_skill:
        lines.append(f"- 本轮用户显式选择了技能：{selected_skill}（请先调用 load_skill 加载）")

    # 6. Last generated batch (for effortless "改第二张" / "第一张放大" resolution)
    if workspace.last_batch_ids:
        by_id = {a["id"]: a for a in artifacts}
        batch_desc = []
        for idx, aid in enumerate(workspace.last_batch_ids, 1):
            a = by_id.get(aid) or {}
            ver = workspace.versions.get(aid)
            label = (ver.label if ver else "") or a.get("label") or ""
            suffix = f"（{label}）" if label else ""
            batch_desc.append(f"第{idx}张={aid}{suffix}")
        lines.append("- 上一批生成的图片顺序（用户说'第一张/第二张'时对应这里）：" + "；".join(batch_desc))

    # 7. Recent session artifacts catalog (compact, last 24)
    recent = artifacts[-24:]
    if recent:
        kind_labels = {
            "upload": "用户上传",
            "table": "表格",
            "image": "生成图",
            "file": "文件",
            "skill_ref": "技能参考",
            "library_ref": "素材库",
            "shared_ref": "共享盘",
            "character_ref": "角色卡",
        }
        cat_items = []
        for a in recent:
            k = kind_labels.get(a.get("kind"), a.get("kind") or "")
            lbl = f"「{a['label']}」" if a.get("label") else ""
            parent = f" ←返修自{a['parent_id']}" if a.get("parent_id") else ""
            cat_items.append(f"{a['id']}({k}{lbl}{parent})")
        lines.append("- 本会话可用资产：" + "，".join(cat_items))
        # Survives recovery / history compaction; only durable execution facts.
        for a in recent:
            meta = a.get("meta") or {}
            if meta.get("reference_count") is None:
                continue
            ids = meta.get("reference_image_ids")
            sources = ", ".join(rid or "未知来源" for rid in ids) if isinstance(ids, list) else "来源记录不完整"
            isolated = meta.get("isolated_reference_image_ids")
            isolation = ", ".join(isolated) if isinstance(isolated, list) else "未知"
            lines.append(
                f"- {a['id']} 的执行参考图回执：{meta['reference_count']} 张，按发送顺序 [{sources}]；"
                f"以动作隔离版本发送的源图 [{isolation}]。以此回执为准，不能根据历史入参推测。"
            )

    # 8. Active multi-step workflow progress
    wf = workspace.active_workflow
    if wf and not wf.is_complete():
        done = [f"{s.id}:{s.label}({s.artifact_id})" for s in wf.steps if s.status in {"done", "confirmed"}]
        todo = [f"{s.id}:{s.label}({s.aspect_ratio},deps={s.depends_on})" for s in wf.steps if s.status == "pending"]
        lines.append(
            f"- 进行中的多步计划 [{wf.skill}]：{wf.scope} | 约束：{wf.constraints} | "
            f"已完成：{', '.join(done) or '无'} | 待执行：{', '.join(todo) or '无'}"
        )

    return "\n".join(lines)
