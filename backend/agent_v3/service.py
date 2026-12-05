"""Session & Turn orchestration service for DesignFlow Agent v3.

- Streams real-time text deltas & clean UI tool/artifact events via EventBus.
- Persists lossless PydanticAI message history (`ModelMessagesTypeAdapter`) + SessionWorkspace to SQLite.
- Handles `DeferredToolRequests` (ask_user) suspend & structured `DeferredToolResults` resume seamlessly,
  including after page refresh or server restart.
"""
from __future__ import annotations

import asyncio
import json
import logging
import re
import uuid
from pathlib import Path
from typing import Any, AsyncIterator, Callable

from pydantic_ai import DeferredToolRequests, DeferredToolResults
from pydantic_ai.messages import (
    ModelMessage,
    ModelMessagesTypeAdapter,
    PartDeltaEvent,
    PartStartEvent,
    TextPart,
    TextPartDelta,
    repair_messages,
)
from pydantic_ai.models import Model

from ..agent2 import memory as mem_store
from ..agent2.service import TABLE_SUFFIXES, slim_table
from ..ai_image import _safe_user_id
from ..character_cards import load_card_refs
from ..config import settings
from ..model_routing import usage_user_scope
from . import context, gates, prompts, store
from .events import EventBus, format_sse
from .runtime import ContextOverflowError, RoutedModel, WorkspaceDeps, create_agent
from .state import QuestionOption, SessionWorkspace, render_workspace_context

logger = logging.getLogger(__name__)

_NEXT_RE = re.compile(r"\[\[NEXT:\s*(.+?)\]\]\s*$", re.S)
_running: dict[str, asyncio.Task] = {}
_user_cancelled: set[str] = set()

INTERRUPTED_MESSAGE = "服务重启，本轮已中断；已提交的任务会在后台继续，完成后结果会补回到这里"


class TurnBusy(Exception):
    """Another turn is already running in this session."""


# Test injection hooks
model_factory: Callable[[str | None, str | None], Model] = lambda sid=None, tid=None: RoutedModel(
    session_id=sid, turn_id=tid
)


def _user_skill_dir(user: dict[str, Any]):
    from .. import main
    return main._user_skill_dir(user)


def _split_next(text: str) -> tuple[str, list[str]]:
    match = _NEXT_RE.search(text or "")
    if not match:
        return (text or "").strip(), []
    options = [o.strip() for o in match.group(1).split("|") if o.strip()][:3]
    return text[: match.start()].rstrip(), options


def save_upload(user: dict[str, Any], session_id: str, data: bytes, filename: str) -> dict[str, Any]:
    suffix = Path(filename or "").suffix.lower() or ".png"
    kind = "table" if suffix in TABLE_SUFFIXES else "upload"
    if kind == "upload" and suffix not in {".png", ".jpg", ".jpeg", ".webp"}:
        suffix = ".png"
    safe_user = re.sub(r"[^A-Za-z0-9_-]", "_", str(user["id"])) or "user"
    folder = settings.output_path / "agent3-uploads" / safe_user / session_id
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{uuid.uuid4().hex}{suffix}"
    path.write_bytes(data)
    url = "/output/" + path.relative_to(settings.output_path).as_posix()
    try:
        return store.create_artifact(
            session_id=session_id,
            user_id=str(user["id"]),
            kind=kind,
            url=url,
            path=str(path),
            label=filename or "",
        )
    except BaseException:
        path.unlink(missing_ok=True)
        raise


def register_characters(
    user: dict[str, Any],
    session_id: str,
    cards: list[dict[str, Any]],
    *,
    created_out: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    registered = store.character_artifact_ids(session_id)
    people = []
    for card in cards:
        person = {
            "id": card["id"],
            "name": card["name"],
            "gender": card["gender"],
            "description": card["description"],
        }
        ids = []
        for image, (data, name) in zip(card["images"], load_card_refs([card])):
            art_id = registered.get(image["id"])
            if not art_id:
                file_name = f"{uuid.uuid4().hex}{Path(name).suffix}"
                out = settings.output_path / "ai-images" / _safe_user_id(user["id"]) / "character-refs" / file_name
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(data)
                try:
                    art = store.create_artifact(
                        session_id=session_id,
                        user_id=str(user["id"]),
                        kind="character_ref",
                        url=f"/ai-images/{_safe_user_id(user['id'])}/character-refs/{file_name}",
                        path=str(out),
                        label=card["name"],
                        meta={"operation": "character_ref", "card_id": card["id"], "image_id": image["id"], "person": person},
                    )
                except BaseException:
                    out.unlink(missing_ok=True)
                    raise
                art_id = art["id"]
                registered[image["id"]] = art_id
                if created_out is not None:
                    created_out.append(art)
            ids.append(art_id)
        people.append({**person, "artifact_ids": ids})
    return people


def _upload_payload(uploads: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{"id": u["id"], "url": u["url"], "kind": u["kind"], "name": u["label"]} for u in uploads]


def _load_history(session: dict[str, Any]) -> list[ModelMessage]:
    raw = session.get("messages_json") or "[]"
    try:
        return list(ModelMessagesTypeAdapter.validate_json(raw))
    except Exception:
        return []


def claim_turn(user: dict[str, Any], session: dict[str, Any], text: str) -> dict[str, Any]:
    turn = store.claim_turn(session["id"], str(user["id"]), text)
    if not turn:
        raise TurnBusy("上一轮还在进行中，请等它完成或先停止")
    return turn


def _build_pending_question(deferred: DeferredToolRequests) -> dict[str, Any]:
    call = deferred.calls[0]
    args = deferred.validated_args.get(call.tool_call_id)
    if not isinstance(args, dict):
        try:
            args = json.loads(call.args) if isinstance(call.args, str) else dict(call.args or {})
        except Exception:
            args = {}
    question = str(args.get("question") or "请补充一下你的要求").strip()
    raw_structured = args.get("structured_options") or []
    raw_options = args.get("options") or []
    structured: list[dict[str, Any]] = []
    if isinstance(raw_structured, list) and raw_structured:
        for idx, opt in enumerate(raw_structured[:4]):
            if isinstance(opt, dict) and opt.get("label"):
                structured.append({
                    "label": str(opt["label"]),
                    "choice_id": str(opt.get("choice_id") or f"opt_{idx + 1}"),
                    **({"artifact_id": str(opt["artifact_id"])} if opt.get("artifact_id") else {}),
                })
    plain_options = [s["label"] for s in structured] if structured else [str(o) for o in raw_options[:4] if str(o).strip()]
    if not structured and plain_options:
        structured = [{"label": lbl, "choice_id": f"opt_{idx + 1}"} for idx, lbl in enumerate(plain_options)]

    return {
        "call_id": call.tool_call_id,
        "extra_call_ids": [c.tool_call_id for c in deferred.calls[1:]],
        "tool": call.tool_name,
        "question": question,
        "options": plain_options,
        "structured_options": structured,
        "kind": str(args.get("kind") or "clarify"),
    }


def _build_instructions(
    deps: WorkspaceDeps,
    session: dict[str, Any],
    summary: str,
) -> str:
    artifacts = store.list_artifacts(deps.session_id)
    default_model, forbidden = gates.resolve_user_model_policy(deps.user_id)
    ws_ctx = render_workspace_context(
        deps.workspace,
        artifacts,
        resolved_default_model=default_model,
        forbidden_models=forbidden,
        turn_characters=deps.turn_characters,
        turn_uploads=deps.turn_uploads,
        selected_skill=deps.selected_skill,
        clarifications_used=deps.workspace.clarification_count(deps.turn_id),
    )
    if summary:
        ws_ctx += f"\n\n## 较早对话摘要\n{summary}"
    return prompts.build_system_prompt(
        user_skill_dir=_user_skill_dir(deps.user),
        memory_index=mem_store.memory_index(deps.user_id),
        workspace_context=ws_ctx,
        include_hidden_skills=deps.is_admin,
    )


async def _stream_bus(initial_event: dict[str, Any], bus: EventBus) -> AsyncIterator[str]:
    """Yield the initial SSE frame and drain live events from the already-running runner."""
    yield format_sse(initial_event)
    while True:
        event = await bus.queue.get()
        if event is None:
            break
        yield format_sse(event)


def _launch_turn(
    *,
    user: dict[str, Any],
    session: dict[str, Any],
    turn_id: str,
    initial_event: dict[str, Any],
    user_prompt: str | None,
    user_turn_text: str,
    deferred_results: DeferredToolResults | None = None,
    uploads: list[dict[str, Any]] | None = None,
    characters: list[dict[str, Any]] | None = None,
    selected_skill: str = "",
) -> AsyncIterator[str]:
    """Start the independent background runner immediately, decoupled from SSE consumption."""
    session_id = session["id"]
    # Always reload the latest persisted session snapshot after claim so a stale pre-upload
    # snapshot can never overwrite messages or workspace saved by a just-finished prior turn.
    session = store.get_session(session_id, str(user["id"])) or session
    bus = EventBus(session_id, turn_id)
    workspace = SessionWorkspace.from_json(session.get("workspace_json"))
    pic_uploads = [u["id"] for u in (uploads or []) if u.get("kind") != "table"]
    if pic_uploads:
        workspace.latest_upload_ids = pic_uploads

    deps = WorkspaceDeps(
        user=user,
        session_id=session_id,
        turn_id=turn_id,
        user_turn_text=user_turn_text,
        workspace=workspace,
        bus=bus,
        selected_skill=selected_skill,
        turn_uploads=uploads or [],
        turn_characters=characters or [],
        user_cancelled=_user_cancelled,
    )

    title = session.get("title") or (user_turn_text or "新对话")[:30]
    full_history = _load_history(session)

    async def runner() -> None:
        with usage_user_scope(str(user.get("id") or "")):
            try:
                model = model_factory(session_id, turn_id)
                agent = create_agent(model=model)
                active_history, summary, active_upto = await context.compact_history_if_needed(session, full_history)
                if active_history:
                    active_history = repair_messages(
                        active_history,
                        repair_last_response=(deferred_results is None),
                    )

                result = None
                for attempt in range(2):
                    instructions = _build_instructions(deps, session, summary)
                    streamed_text_parts: list[str] = []
                    try:
                        async with agent.run_stream_events(
                            user_prompt=user_prompt,
                            message_history=active_history or None,
                            deferred_tool_results=deferred_results,
                            deps=deps,
                            instructions=instructions,
                        ) as stream:
                            async for ev in stream:
                                if isinstance(ev, PartStartEvent) and isinstance(ev.part, TextPart) and ev.part.content:
                                    streamed_text_parts.append(ev.part.content)
                                    await bus.emit_ui("message.delta", {"text": ev.part.content})
                                elif isinstance(ev, PartDeltaEvent) and isinstance(ev.delta, TextPartDelta) and ev.delta.content_delta:
                                    streamed_text_parts.append(ev.delta.content_delta)
                                    await bus.emit_ui("message.delta", {"text": ev.delta.content_delta})
                            result = stream.result
                        break
                    except ContextOverflowError:
                        if attempt > 0:
                            raise
                        await bus.emit_ui("context.compacting", {})
                        active_history, summary, active_upto = await context.compact_history_if_needed(
                            session, full_history, force=True
                        )
                        if active_history:
                            active_history = repair_messages(
                                active_history,
                                repair_last_response=(deferred_results is None),
                            )

                assert result is not None
                # Persist full history (prefix before the actual compaction cut + new run messages) atomically with cursor
                combined_messages = full_history[:active_upto] + list(result.all_messages())
                messages_json = ModelMessagesTypeAdapter.dump_json(combined_messages).decode("utf-8")

                if isinstance(result.output, DeferredToolRequests):
                    pending = _build_pending_question(result.output)
                    deps.workspace.increment_clarification(turn_id)
                    store.save_session_state(
                        session_id,
                        messages_json=messages_json,
                        workspace_json=deps.workspace.to_json(),
                        title=title,
                        summary=summary,
                        compacted_upto=active_upto,
                    )
                    store.update_turn(turn_id, status="waiting_user", pending=pending)
                    await bus.emit_ui("input.required", pending)
                else:
                    clean_text, suggestions = _split_next(str(result.output or ""))
                    store.save_session_state(
                        session_id,
                        messages_json=messages_json,
                        workspace_json=deps.workspace.to_json(),
                        title=title,
                        summary=summary,
                        compacted_upto=active_upto,
                    )
                    if suggestions:
                        await bus.emit_ui("suggestions", {"options": suggestions})
                    await bus.emit_ui("turn.finished", {"text": clean_text})
                    store.update_turn(turn_id, status="done")

            except asyncio.CancelledError:
                store.save_session_state(session_id, workspace_json=deps.workspace.to_json(), title=title)
                if turn_id in _user_cancelled:
                    store.update_turn(turn_id, status="cancelled")
                    await bus.emit_ui("turn.cancelled", {})
                else:
                    store.update_turn(turn_id, status="failed", error=INTERRUPTED_MESSAGE)
                    await bus.emit_ui("turn.failed", {"message": INTERRUPTED_MESSAGE})
            except Exception as exc:
                logger.exception("[agent3] turn %s failed", turn_id)
                store.save_session_state(session_id, workspace_json=deps.workspace.to_json(), title=title)
                friendly = _friendly_error(exc)
                await bus.emit_trace("turn.exception", {"error": f"{type(exc).__name__}: {exc}"})
                store.update_turn(turn_id, status="failed", error=friendly)
                await bus.emit_ui("turn.failed", {"message": friendly})
            finally:
                _running.pop(turn_id, None)
                _user_cancelled.discard(turn_id)
                await bus.close()

    task = asyncio.create_task(runner())
    _running[turn_id] = task
    return _stream_bus(initial_event, bus)


def _friendly_error(exc: Exception) -> str:
    msg = str(exc).strip()
    if any(ord(ch) > 0x2E7F for ch in msg) and len(msg) <= 200:
        return msg
    return "本轮处理遇到临时异常，已有结果已保留，请稍后重试。"


def start_turn(
    user: dict[str, Any],
    session: dict[str, Any],
    text: str,
    uploads: list[dict[str, Any]],
    *,
    skill: str = "",
    turn: dict[str, Any] | None = None,
    characters: list[dict[str, Any]] | None = None,
    request_id: str = "",
) -> AsyncIterator[str]:
    turn = turn or claim_turn(user, session, text)
    session = store.get_session(session["id"], str(user["id"])) or session
    first = store.append_event(
        session["id"],
        turn["id"],
        "turn.started",
        {
            "text": text,
            "request_id": request_id,
            "uploads": _upload_payload(uploads),
            **({"skill": skill} if skill else {}),
            **({"characters": characters} if characters else {}),
        },
        channel="ui",
    )

    prompt_parts = [text or "（用户上传了素材，未附文字）"]
    recovered = store.take_unannounced_recovered(session["id"])
    if recovered:
        rec_desc = "、".join(r["id"] + (f"（{r['label']}）" if r.get("label") else "") for r in recovered)
        prompt_parts.append(f"[后台补回图片：{rec_desc}]")

    return _launch_turn(
        user=user,
        session=session,
        turn_id=turn["id"],
        initial_event=first,
        user_prompt="\n\n".join(prompt_parts),
        user_turn_text=text,
        uploads=uploads,
        characters=characters,
        selected_skill=skill,
    )


def resume_turn(
    user: dict[str, Any],
    session: dict[str, Any],
    turn: dict[str, Any],
    answer: str,
    *,
    choice_payload: dict[str, Any] | None = None,
    claimed: bool = False,
    uploads: list[dict[str, Any]] | None = None,
    request_id: str = "",
) -> AsyncIterator[str]:
    pending = json.loads(turn.get("pending_json") or "{}")
    if not pending.get("call_id") or not (claimed or store.claim_answer(turn["id"], str(user["id"]))):
        raise ValueError("这一轮没有在等待回答")

    session = store.get_session(session["id"], str(user["id"])) or session
    uploads = uploads or []
    ans_event = store.append_event(
        session["id"],
        turn["id"],
        "input.answered",
        {
            "answer": answer,
            "request_id": request_id,
            **({"choice_payload": choice_payload} if choice_payload else {}),
            **({"uploads": _upload_payload(uploads)} if uploads else {}),
        },
        channel="ui",
    )

    # Resolve structured choice payload automatically if user clicked an option
    resolved_payload = dict(choice_payload or {})
    if not resolved_payload and answer:
        for opt in pending.get("structured_options") or []:
            if opt.get("label") == answer:
                resolved_payload = opt
                break

    call_result: dict[str, Any] = {"answer": answer or "（上传了附件）"}
    if resolved_payload:
        call_result["selected_option"] = resolved_payload
    if uploads:
        call_result["uploaded_artifacts"] = _upload_payload(uploads)

    calls_map: dict[str, Any] = {pending["call_id"]: call_result}
    for extra_id in pending.get("extra_call_ids") or []:
        calls_map[extra_id] = {"note": "已合并到主问题一并回答"}

    combined_text = (str(turn.get("user_input") or "") + "\n" + answer).strip()
    return _launch_turn(
        user=user,
        session=session,
        turn_id=turn["id"],
        initial_event=ans_event,
        user_prompt=None,
        user_turn_text=combined_text,
        deferred_results=DeferredToolResults(calls=calls_map),
        uploads=uploads,
        characters=store.turn_characters(turn["id"]),
        selected_skill=store.turn_skill(turn["id"]),
    )


def cancel_turn(turn_id: str) -> bool:
    task = _running.get(turn_id)
    if not task:
        return False
    _user_cancelled.add(turn_id)
    task.cancel()
    return True


def fail_stale_turns() -> None:
    for row in store.fail_stale_turns(INTERRUPTED_MESSAGE):
        store.append_event(row["session_id"], row["id"], "turn.failed", {"message": INTERRUPTED_MESSAGE}, channel="ui")
