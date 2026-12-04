"""Lightweight context window compaction for PydanticAI ModelMessage history."""
from __future__ import annotations

import json
import logging
from typing import Sequence

from pydantic_ai.messages import (
    ModelMessage,
    ModelRequest,
    ModelResponse,
    TextPart,
    ToolCallPart,
    ToolReturnPart,
    UserPromptPart,
)

from ..model_routing import routed_chat_completion
from . import store

logger = logging.getLogger(__name__)

COMPACT_TRIGGER_TOKENS = 200_000
KEEP_RECENT_MESSAGES = 14
SUMMARY_INPUT_CHARS = 180_000

_SUMMARY_PROMPT = (
    "请将以下较早的设计对话整理为简洁摘要（不超过 1200 字），务必保留："
    "用户目标与偏好、已确定的模型/比例/文案约束、关键图片 ID（img_ 开头）及用途、未完成事项。"
    "不要寒暄，不要编造。"
)


def estimate_messages_tokens(messages: Sequence[ModelMessage]) -> int:
    total = 0
    for msg in messages:
        for part in msg.parts:
            text = ""
            if isinstance(part, (UserPromptPart, TextPart)):
                text = str(part.content or "")
            elif isinstance(part, ToolCallPart):
                text = f"{part.tool_name}:{part.args}"
            elif isinstance(part, ToolReturnPart):
                text = str(part.content or "")
            wide = sum(1 for ch in text if ord(ch) > 0x2E7F)
            total += wide + (len(text) - wide) // 4
    return total


def _render_for_summary(messages: Sequence[ModelMessage]) -> str:
    lines: list[str] = []
    for msg in messages:
        for part in msg.parts:
            if isinstance(part, UserPromptPart):
                lines.append(f"用户：{str(part.content or '')[:1000]}")
            elif isinstance(part, TextPart):
                lines.append(f"Agent：{part.content[:1000]}")
            elif isinstance(part, ToolCallPart):
                lines.append(f"调用工具 {part.tool_name}：{str(part.args)[:400]}")
            elif isinstance(part, ToolReturnPart):
                lines.append(f"工具返回 {part.tool_name}：{str(part.content)[:400]}")
    text = "\n".join(lines)
    return text if len(text) <= SUMMARY_INPUT_CHARS else "…（更早记录省略）\n" + text[-SUMMARY_INPUT_CHARS:]


async def compact_history_if_needed(
    session: dict,
    messages: list[ModelMessage],
    *,
    force: bool = False,
) -> tuple[list[ModelMessage], str]:
    """Return (active_messages_window, summary_text)."""
    summary = str(session.get("summary") or "")
    upto = int(session.get("compacted_upto") or 0)
    window = messages[upto:]
    if not force and estimate_messages_tokens(window) <= COMPACT_TRIGGER_TOKENS:
        return window, summary
    if len(window) <= KEEP_RECENT_MESSAGES:
        return window, summary

    # Find a clean split point that starts on a ModelRequest (user turn boundary)
    target_cut = len(messages) - KEEP_RECENT_MESSAGES
    cut = target_cut
    while cut > upto and not isinstance(messages[cut], ModelRequest):
        cut -= 1
    if cut <= upto:
        return window, summary

    older = messages[upto:cut]
    body = (f"【此前摘要】\n{summary}\n\n" if summary else "") + f"【对话记录】\n{_render_for_summary(older)}"
    try:
        resp = await routed_chat_completion(
            "agent_llm",
            {
                "messages": [
                    {"role": "system", "content": _SUMMARY_PROMPT},
                    {"role": "user", "content": body},
                ],
                "temperature": 0.2,
            },
            timeout=120,
            validate=lambda t: bool(t.strip()),
        )
        new_summary = str(
            (((resp.json() or {}).get("choices") or [{}])[0].get("message") or {}).get("content") or ""
        ).strip()
    except Exception:
        logger.exception("[agent3] compaction failed for session %s", session.get("id"))
        return window, summary

    if new_summary:
        store.save_compaction(session["id"], new_summary, cut)
        return messages[cut:], new_summary
    return window, summary
