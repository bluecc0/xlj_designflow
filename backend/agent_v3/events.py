"""Dual-channel event bus for Agent v3.

- UI channel (`channel="ui"`): Clean, structured events pushed over SSE and replayed on reconnect.
  Never contains ModelRetry hints, internal prompts, or raw Python tracebacks.
- Trace channel (`channel="trace"`): Complete diagnostics (compiled refs, tool retries, routing info,
  raw model steps) persisted to SQLite for admin inspection and auditing.
"""
from __future__ import annotations

import asyncio
import json
from typing import Any

from . import store


def format_sse(event: dict[str, Any]) -> str:
    return f"event: {event['type']}\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"


class EventBus:
    """Per-turn event bus backed by SQLite + in-memory asyncio.Queue for real-time SSE."""

    def __init__(self, session_id: str, turn_id: str) -> None:
        self.session_id = session_id
        self.turn_id = turn_id
        self.queue: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue()

    async def emit_ui(self, event_type: str, payload: dict[str, Any]) -> dict[str, Any]:
        event = store.append_event(self.session_id, self.turn_id, event_type, payload, channel="ui")
        await self.queue.put(event)
        return event

    async def emit_trace(self, event_type: str, payload: dict[str, Any]) -> dict[str, Any]:
        return store.append_event(self.session_id, self.turn_id, event_type, payload, channel="trace")

    async def publish_persisted_ui(self, event: dict[str, Any]) -> None:
        """Push an already-persisted UI event (e.g., atomic artifact.created) to the live SSE stream."""
        await self.queue.put(event)

    async def close(self) -> None:
        await self.queue.put(None)
