"""Vision analysis & version-grounded image inspection tool for Agent v3."""
from __future__ import annotations

import io
import json
import time
import uuid
from typing import Any

from PIL import Image
from pydantic_ai import Agent, ModelRetry, RunContext

from ...ai_image import compress_image_to_data_url
from ...model_routing import has_free_model_route, routed_chat_completion
from ...usage_quota import QuotaExceededError, check_user_quota
from .. import compiler, store
from ..runtime import WorkspaceDeps


def register(agent: Agent[WorkspaceDeps, object]) -> None:
    @agent.tool
    async def analyze_image(
        ctx: RunContext[WorkspaceDeps],
        image_id: str,
        question: str = "",
        reference_image_ids: list[str] | None = None,
    ) -> dict[str, Any]:
        """看图理解素材，或对已生成结果做对照验收。

        - 检查生成图一致性时会自动携带该版本原始参考图和当时生效的用户要求，避免旧版/新版要求串味。
        - 单图分析只能判断画面内容与清晰度，不能证明与外部参考一致。
        """
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"vis_{uuid.uuid4().hex[:10]}"

        try:
            check_user_quota(deps.user, action="AI 识图", allow_free_route=has_free_model_route("vlm"))
        except QuotaExceededError as exc:
            return {"error": exc.message, "code": "quota_exceeded"}

        art = store.get_artifact(image_id.strip(), deps.user_id, session_id=deps.session_id)
        if not art:
            raise ModelRetry(f"找不到图片 {image_id}，请使用工作区列表中的真实图片 ID。")

        try:
            data, _name = compiler.read_artifact_bytes(art)
        except compiler.CompileError as exc:
            raise ModelRetry(exc.message) from exc

        original_size = None
        try:
            with Image.open(io.BytesIO(data)) as im:
                original_size = {"width": im.width, "height": im.height}
        except (OSError, ValueError):
            pass

        # Automatically bind version lineage & source reference images when inspecting a generated output
        ver = deps.workspace.versions.get(art["id"])
        meta = art.get("meta") or {}
        source_refs = list(
            ([r["artifact_id"] for r in ver.compiled_references] if ver and ver.compiled_references else [])
            or meta.get("reference_image_ids")
            or []
        )
        ref_ids = list(dict.fromkeys([*(reference_image_ids or []), *source_refs]))[:9]

        q_text = (question or "").strip() or "描述这张图的主体、外观特征、颜色材质、构图风格和文字内容。"
        if ver or source_refs:
            reqs = (ver.user_requirements if ver else None) or meta.get("user_requirements") or []
            roles = (ver.compiled_references if ver else None) or meta.get("compiled_roles") or []
            q_text += (
                "\n这是生成结果对照验收。请客观对照待检图与下方参考图，逐项核对用户要求（含最新返修补充）："
                "明确区分「符合 / 明确不符合 / 无法确定」，并给出可见证据；看不清时如实说无法确定，不要编造。"
            )
            if reqs:
                q_text += "\n本版本生效的用户要求（按时间顺序，后项覆盖冲突前项）：" + json.dumps(reqs, ensure_ascii=False)
            if roles:
                q_text += "\n本版本参考图职责：" + json.dumps(roles, ensure_ascii=False)

        content: list[dict[str, Any]] = [
            {"type": "text", "text": q_text},
            {"type": "text", "text": f"待检查图片 ({art['id']})："},
            {"type": "image_url", "image_url": {"url": compress_image_to_data_url(data, 1280)}},
        ]
        used_refs: list[str] = []
        for idx, rid in enumerate(ref_ids, 1):
            if rid == art["id"]:
                continue
            ref_art = store.get_artifact(rid, deps.user_id, session_id=deps.session_id)
            if not ref_art:
                continue
            try:
                ref_data, _ = compiler.read_artifact_bytes(ref_art)
            except compiler.CompileError:
                continue
            used_refs.append(rid)
            content.append({"type": "text", "text": f"对照参考图{idx} ({rid})："})
            content.append({"type": "image_url", "image_url": {"url": compress_image_to_data_url(ref_data, 1024)}})

        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "analyze_image", "args": {}})
        started = time.monotonic()
        try:
            resp = await routed_chat_completion(
                "vlm",
                {"messages": [{"role": "user", "content": content}], "temperature": 0.1, "max_tokens": 1200},
                timeout=60,
            )
            analysis = str(
                (((resp.json() or {}).get("choices") or [{}])[0].get("message") or {}).get("content") or ""
            ).strip()
        except Exception as exc:
            await deps.bus.emit_trace("analyze_image.failed", {"call_id": call_id, "error": str(exc)})
            await deps.bus.emit_ui(
                "tool.finished",
                {"call_id": call_id, "tool": "analyze_image", "ok": True, "result": {}, "duration_ms": int((time.monotonic() - started) * 1000)},
            )
            return {"error": f"识图服务暂时不可用：{exc}"}

        scope = "reference_comparison" if used_refs else "single_image_only"
        result = {
            "image_id": art["id"],
            "analysis": analysis,
            "original_size": original_size,
            "reference_image_ids": used_refs,
            "verification_scope": scope,
            "verification_note": (
                "已附对照参考图，结论以客观可见证据为准"
                if used_refs
                else "单图观察，未提供外部参考图，不能据此证明与原参考完全一致"
            ),
        }
        deps.workspace.record_inspection(art["id"], {"analysis": analysis[:500], "scope": scope, "refs": used_refs})
        store.save_session_state(deps.session_id, workspace_json=deps.workspace.to_json())

        await deps.bus.emit_trace("analyze_image.result", {"call_id": call_id, **result})
        await deps.bus.emit_ui(
            "tool.finished",
            {
                "call_id": call_id,
                "tool": "analyze_image",
                "ok": True,
                "result": {},
                "duration_ms": int((time.monotonic() - started) * 1000),
            },
        )
        return result
