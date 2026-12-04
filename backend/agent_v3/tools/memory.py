"""Cross-session user memory tool (shares storage with agent2.memory for seamless migration)."""
from __future__ import annotations

import time
import uuid
from typing import Any, Literal

from pydantic_ai import Agent, ModelRetry, RunContext

from ...agent2 import memory as mem_store
from ...agent2.image_constraints import explicit_models
from ..runtime import WorkspaceDeps


def register(agent: Agent[WorkspaceDeps, object]) -> None:
    @agent.tool
    async def remember(
        ctx: RunContext[WorkspaceDeps],
        action: Literal["add", "update", "delete"] = "add",
        content: str = "",
        kind: Literal["preference", "fact"] = "preference",
        memory_id: str = "",
    ) -> dict[str, Any]:
        """管理用户跨会话长期记忆（长期偏好或店铺/商品事实，不记录一次性需求）。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"mem_{uuid.uuid4().hex[:10]}"
        if action in {"add", "update"}:
            requested = explicit_models(deps.user_turn_text)
            remembered = explicit_models(content)
            if requested and remembered and not remembered <= requested:
                await deps.bus.emit_trace("remember.rejected", {"call_id": call_id, "error": "model_mismatch"})
                raise ModelRetry("记忆中的模型与用户本轮明确指定的模型冲突，不得保存错误偏好，请按用户原话修正。")
        await deps.bus.emit_ui(
            "tool.started",
            {"call_id": call_id, "tool": "remember", "args": {"action": action, "content": content[:80]}},
        )
        started = time.monotonic()
        try:
            if action == "add":
                entry = mem_store.add_memory(
                    deps.user_id,
                    content,
                    kind,
                    source_session=deps.session_id,
                    username=str(deps.user.get("username") or ""),
                )
                out = {"ok": True, "memory": {"id": entry["id"], "kind": entry["kind"], "content": entry["content"]}}
            elif action == "update":
                entry = mem_store.update_memory(deps.user_id, memory_id, content, kind)
                out = {"ok": True, "memory": {"id": entry["id"], "kind": entry["kind"], "content": entry["content"]}}
            else:
                mem_store.delete_memory(deps.user_id, memory_id)
                out = {"ok": True, "deleted": memory_id}
        except mem_store.MemoryError as exc:
            await deps.bus.emit_trace("remember.rejected", {"call_id": call_id, "error": str(exc)})
            raise ModelRetry(str(exc)) from exc

        await deps.bus.emit_ui(
            "tool.finished",
            {
                "call_id": call_id,
                "tool": "remember",
                "ok": True,
                "result": {"ok": True},
                "duration_ms": int((time.monotonic() - started) * 1000),
            },
        )
        return out
