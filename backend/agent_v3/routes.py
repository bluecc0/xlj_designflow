"""HTTP/SSE API routes for DesignFlow Agent v3 (/agent3/*).

Supports:
- Standard session & turn CRUD/SSE streaming (clean UI channel, zero regex scrubbing).
- Structured `choice_payload` on `/turns/{turn_id}/answer`.
- Grayscale access check (`GET /agent3/config`) & admin trace inspection (`GET /agent3/sessions/{session_id}/traces`).
"""
from __future__ import annotations

import asyncio
import io
import json
import os
from pathlib import Path
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import StreamingResponse
from PIL import Image

from ..character_cards import resolve_cards
from ..model_routing import has_free_model_route, set_usage_user
from ..usage_quota import enforce_user_quota_http
from . import service, store

router = APIRouter(prefix="/agent3")

MAX_UPLOADS = 9
MAX_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_TABLE_BYTES = 200 * 1024 * 1024
MAX_TABLE_UPLOADS = 3
_table_slots = asyncio.Semaphore(1)


def _is_image(data: bytes) -> bool:
    try:
        with Image.open(io.BytesIO(data)) as img:
            img.verify()
        return True
    except Exception:
        return False


def _user(request: Request) -> dict[str, Any]:
    user = getattr(request.state, "user", None)
    if not user:
        raise HTTPException(401, "请先登录")
    set_usage_user(user.get("id"))
    return user


def is_v3_enabled_for_user(user: dict[str, Any]) -> bool:
    """Enabled for all users by default; set AGENT_V3_ALLOW_USERS=off or a comma-separated allowlist to restrict."""
    raw = os.getenv("AGENT_V3_ALLOW_USERS", "*").strip()
    if raw.lower() in {"off", "none", "false", "0"}:
        return user.get("role") == "admin"
    if not raw or raw == "*":
        return True
    if user.get("role") == "admin":
        return True
    allowed = {tok.strip().lower() for tok in raw.split(",") if tok.strip()}
    if "*" in allowed:
        return True
    uid = str(user.get("id") or "").lower()
    uname = str(user.get("username") or "").lower()
    return uid in allowed or uname in allowed


def _require_v3_access(user: dict[str, Any]) -> None:
    if not is_v3_enabled_for_user(user):
        raise HTTPException(403, "Agent v3 正在灰度测试中，当前账号尚未开通")


def _session(request: Request, session_id: str) -> tuple[dict[str, Any], dict[str, Any]]:
    user = _user(request)
    _require_v3_access(user)
    session = store.get_session(session_id, str(user["id"]))
    if not session:
        raise HTTPException(404, "会话不存在")
    return user, session


def _stream(gen) -> StreamingResponse:
    return StreamingResponse(
        gen,
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


async def _read_uploads(images: list[UploadFile], files: list[UploadFile]) -> list[tuple[bytes, str]]:
    if len(images or []) > MAX_UPLOADS:
        raise HTTPException(400, f"一次最多上传 {MAX_UPLOADS} 张图片")
    saved: list[tuple[bytes, str]] = []
    for upload in images or []:
        data = await upload.read(MAX_UPLOAD_BYTES + 1)
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(400, "单张图片不能超过 20MB")
        if data and not _is_image(data):
            raise HTTPException(400, f"{upload.filename or '文件'} 不是图片；支持上传图片和表格（xlsx、xlsm、csv）")
        if data:
            saved.append((data, upload.filename or ""))
    if len(files or []) > MAX_TABLE_UPLOADS:
        raise HTTPException(400, f"一次最多上传 {MAX_TABLE_UPLOADS} 个表格")
    for upload in files or []:
        if Path(upload.filename or "").suffix.lower() not in service.TABLE_SUFFIXES:
            raise HTTPException(400, f"{upload.filename or '文件'} 不是表格；支持 xlsx、xlsm、csv")
        data = await upload.read(MAX_TABLE_BYTES + 1)
        if len(data) > MAX_TABLE_BYTES:
            raise HTTPException(400, f"单个表格不能超过 {MAX_TABLE_BYTES // 1024 // 1024}MB")
        if data:
            async with _table_slots:
                data = await asyncio.to_thread(service.slim_table, data, upload.filename or "")
            saved.append((data, upload.filename or ""))
    return saved


@router.get("/config")
def get_config(request: Request):
    user = _user(request)
    return {
        "enabled": is_v3_enabled_for_user(user),
        "is_admin": user.get("role") == "admin",
        "version": "v3",
    }


@router.post("/sessions")
def create_session(request: Request):
    user = _user(request)
    _require_v3_access(user)
    return store.create_session(str(user["id"]))


@router.get("/sessions")
def list_sessions(request: Request):
    user = _user(request)
    _require_v3_access(user)
    return {"sessions": store.list_sessions(str(user["id"]))}


@router.get("/sessions/{session_id}")
def get_session(request: Request, session_id: str, after_seq: int = 0):
    _user_, session = _session(request, session_id)
    snap = store.session_snapshot(session_id, after_seq)
    return {
        "session": {k: session[k] for k in ("id", "title", "created_at", "updated_at")},
        **snap,
    }


@router.delete("/sessions/{session_id}")
def delete_session(request: Request, session_id: str):
    user = _user(request)
    _require_v3_access(user)
    if not store.delete_session(session_id, str(user["id"])):
        raise HTTPException(404, "会话不存在")
    return {"ok": True}


@router.get("/sessions/{session_id}/traces")
def get_session_traces(request: Request, session_id: str, after_seq: int = 0):
    """Admin-only full audit trace viewer (UI + trace events + workspace state)."""
    user = _user(request)
    if user.get("role") != "admin":
        raise HTTPException(403, "仅管理员可查看执行轨迹")
    session = store.get_session_admin(session_id)
    if not session:
        raise HTTPException(404, "会话不存在")
    events = store.list_events(session_id, after_seq, channel=None)
    workspace = json.loads(session.get("workspace_json") or "{}")
    return {
        "session": {k: session[k] for k in ("id", "user_id", "title", "created_at", "updated_at")},
        "workspace": workspace,
        "events": events,
    }


def _cleanup_uploads(uploads: list[dict[str, Any]], user_id: str) -> None:
    """Remove artifacts & local files created during a failed turn startup."""
    for art in uploads:
        try:
            store.delete_artifact(art["id"], user_id)
        except Exception:
            pass
        try:
            p = Path(str(art.get("path") or ""))
            if p.is_file():
                p.unlink(missing_ok=True)
        except Exception:
            pass


@router.post("/sessions/{session_id}/messages")
async def send_message(
    request: Request,
    session_id: str,
    message: str = Form(""),
    skill: str = Form(""),
    images: list[UploadFile] = File(default=[]),
    files: list[UploadFile] = File(default=[]),
    character_ids: str = Form(""),
    request_id: str = Form(""),
):
    user, session = _session(request, session_id)
    enforce_user_quota_http(user, action="Agent 对话与生图", allow_free_route=has_free_model_route("agent_llm"))
    text = message.strip()
    cards = resolve_cards(user, character_ids)
    if not text and not images and not files:
        raise HTTPException(400, "消息不能为空")
    # Stage & validate attachments in memory BEFORE claiming, so 409 busy leaves zero side effects.
    saved = await _read_uploads(images, files)
    claimed = store.claim_turn_with_session(session_id, str(user["id"]), text)
    if not claimed:
        raise HTTPException(409, "上一轮还在进行中，请等它完成或先停止")
    turn, fresh_session = claimed
    uploads: list[dict[str, Any]] = []
    created_char_refs: list[dict[str, Any]] = []
    try:
        characters = await asyncio.to_thread(
            service.register_characters, user, session_id, cards, created_out=created_char_refs
        )
        for data, name in saved:
            uploads.append(await asyncio.to_thread(service.save_upload, user, session_id, data, name))
        stream = service.start_turn(
            user,
            fresh_session,
            text,
            uploads,
            skill=skill.strip(),
            turn=turn,
            characters=characters,
            request_id=request_id if isinstance(request_id, str) else "",
        )
    except BaseException:
        _cleanup_uploads(uploads + created_char_refs, str(user["id"]))
        store.update_turn(turn["id"], status="failed", error="启动本轮任务失败，请重试")
        raise
    return _stream(stream)


@router.post("/turns/{turn_id}/answer")
async def answer(
    request: Request,
    turn_id: str,
    answer: str = Form(""),
    choice_payload: str = Form(""),
    request_id: str = Form(""),
    images: list[UploadFile] = File(default=[]),
    files: list[UploadFile] = File(default=[]),
):
    user = _user(request)
    _require_v3_access(user)
    turn = store.get_turn(turn_id, str(user["id"]))
    if not turn:
        raise HTTPException(404, "轮次不存在")
    _user_, session = _session(request, turn["session_id"])
    enforce_user_quota_http(user, action="Agent 继续执行", allow_free_route=has_free_model_route("agent_llm"))
    text = answer.strip()
    parsed_choice: dict[str, Any] | None = None
    if choice_payload.strip():
        try:
            raw_obj = json.loads(choice_payload)
            if isinstance(raw_obj, dict):
                parsed_choice = raw_obj
        except ValueError:
            parsed_choice = None
    if not text and not parsed_choice and not images and not files:
        raise HTTPException(400, "回答不能为空")
    # Stage & validate attachments in memory BEFORE claiming answer, so 409 leaves zero side effects.
    saved = await _read_uploads(images, files)
    claimed = store.claim_answer_with_state(turn_id, str(user["id"]))
    if not claimed:
        raise HTTPException(409, "这一轮没有在等待回答")
    fresh_turn, fresh_session = claimed
    uploads: list[dict[str, Any]] = []
    try:
        for data, name in saved:
            uploads.append(await asyncio.to_thread(service.save_upload, user, fresh_session["id"], data, name))
        stream = service.resume_turn(
            user,
            fresh_session,
            fresh_turn,
            text,
            choice_payload=parsed_choice,
            claimed=True,
            uploads=uploads,
            request_id=request_id if isinstance(request_id, str) else "",
        )
    except BaseException:
        _cleanup_uploads(uploads, str(user["id"]))
        store.restore_waiting_turn(turn_id, str(user["id"]))
        raise
    return _stream(stream)


@router.post("/turns/{turn_id}/cancel")
def cancel(request: Request, turn_id: str):
    user = _user(request)
    _require_v3_access(user)
    if not store.get_turn(turn_id, str(user["id"])):
        raise HTTPException(404, "轮次不存在")
    return {"cancelled": service.cancel_turn(turn_id)}
