"""新版 Agent 的 HTTP 接口。鉴权沿用全局中间件（request.state.user）。"""
from __future__ import annotations

import asyncio
import io
import os
import time
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import StreamingResponse
from PIL import Image

from ..character_cards import resolve_cards
from ..model_routing import has_free_model_route
from ..usage_quota import enforce_user_quota_http
from . import service, store, user_facing

router = APIRouter(prefix="/agent2")

MAX_UPLOADS = 9  # 与输入框参考图上限一致（换装最多 1 张人物 + 8 张服装）
MAX_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_TABLE_BYTES = 200 * 1024 * 1024  # 铺品表常嵌着大量商品图，文件很大；保存时会去掉图片
MAX_TABLE_UPLOADS = 3
_table_slots = asyncio.Semaphore(1)  # 同时处理的大表格数


def _is_image(data: bytes) -> bool:
    try:
        with Image.open(io.BytesIO(data)) as img:
            img.verify()
        return True
    except Exception:
        return False


def _user(request: Request) -> dict:
    user = getattr(request.state, "user", None)
    if not user:
        raise HTTPException(401, "请先登录")
    from ..model_routing import set_usage_user
    set_usage_user(user.get("id"))
    return user


def _session(request: Request, session_id: str) -> tuple[dict, dict]:
    user = _user(request)
    session = store.get_session(session_id, user["id"])
    if not session:
        raise HTTPException(404, "会话不存在")
    return user, session


# Agent v3 全量替换后，v2 仅保留历史读取、删除、取消与「切换前已在等待回答的轮次」收尾；
# 新建会话与发送新消息一律拒绝（应急回滚可设 AGENT2_ALLOW_NEW_WORK=1 重新开放）。
V2_RETIRED_MESSAGE = "旧版 Agent 已升级为新版，旧对话仅支持查看；请在新版对话中继续。"
V2_ANSWER_GRACE_SECONDS = 24 * 3600


def _v2_new_work_allowed() -> bool:
    return os.getenv("AGENT2_ALLOW_NEW_WORK", "").strip().lower() in {"1", "true", "yes", "on"}


def _reject_new_v2_work() -> None:
    if not _v2_new_work_allowed():
        raise HTTPException(410, V2_RETIRED_MESSAGE)


async def _sanitized_sse(gen):
    async for chunk in gen:
        yield user_facing.sanitize_sse_chunk(chunk)


def _stream(gen) -> StreamingResponse:
    return StreamingResponse(_sanitized_sse(gen), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@router.post("/sessions")
def create_session(request: Request):
    user = _user(request)
    _reject_new_v2_work()
    return store.create_session(user["id"])


@router.get("/sessions")
def list_sessions(request: Request):
    return {"sessions": store.list_sessions(_user(request)["id"])}


@router.get("/sessions/{session_id}")
def get_session(request: Request, session_id: str, after_seq: int = 0):
    _user_, session = _session(request, session_id)
    # active_turn：刷新或断线后，前端据此按 seq 续接事件直到这一轮结束；
    # pending_jobs：还有后台生图没交付时，前端在本轮结束后继续低频轮询，接收重启恢复后补回的图片。
    # 三者来自同一个读事务，前端据此停止轮询时不会漏掉刚写入的事件
    snap = store.session_snapshot(session_id, after_seq)
    snap["events"] = user_facing.sanitize_events_for_client(snap.get("events") or [])
    return {"session": {k: session[k] for k in ("id", "title", "created_at", "updated_at")},
            **snap}


@router.delete("/sessions/{session_id}")
def delete_session(request: Request, session_id: str):
    if not store.delete_session(session_id, _user(request)["id"]):
        raise HTTPException(404, "会话不存在")
    return {"ok": True}


async def _read_uploads(images: list[UploadFile], files: list[UploadFile]) -> list[tuple[bytes, str]]:
    """校验并读出随消息上传的图片和表格，返回 [(内容, 文件名)]。发消息和回答提问共用。"""
    if len(images or []) > MAX_UPLOADS:
        raise HTTPException(400, f"一次最多上传 {MAX_UPLOADS} 张图片")
    saved: list[tuple[bytes, str]] = []
    for upload in images or []:
        data = await upload.read(MAX_UPLOAD_BYTES + 1)
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(400, "单张图片不能超过 20MB")
        if data and not _is_image(data):
            raise HTTPException(400, f"{upload.filename or '文件'} 不是图片；Agent 支持上传图片和表格（xlsx、xlsm、csv）")
        if data:
            saved.append((data, upload.filename or ""))
    # 表格（xlsx / csv）：给价格核对等工具读取
    if len(files or []) > MAX_TABLE_UPLOADS:
        raise HTTPException(400, f"一次最多上传 {MAX_TABLE_UPLOADS} 个表格")
    for upload in files or []:
        if Path(upload.filename or "").suffix.lower() not in service.TABLE_SUFFIXES:
            raise HTTPException(400, f"{upload.filename or '文件'} 不是表格；支持 xlsx、xlsm、csv")
        data = await upload.read(MAX_TABLE_BYTES + 1)
        if len(data) > MAX_TABLE_BYTES:
            raise HTTPException(400, f"单个表格不能超过 {MAX_TABLE_BYTES // 1024 // 1024}MB")
        if data:
            # 解压、去掉嵌入图片、试解析都很耗 CPU：放到工作线程，并且同一时间只处理一个，不卡住其他请求
            async with _table_slots:
                data = await asyncio.to_thread(service.slim_table, data, upload.filename or "")
            saved.append((data, upload.filename or ""))
    return saved


@router.post("/sessions/{session_id}/messages")
async def send_message(request: Request, session_id: str, message: str = Form(""), skill: str = Form(""),
                       images: list[UploadFile] = File(default=[]), files: list[UploadFile] = File(default=[]),
                       character_ids: str = Form("")):
    user, session = _session(request, session_id)
    _reject_new_v2_work()
    enforce_user_quota_http(user, action="Agent 对话与生图", allow_free_route=has_free_model_route("agent_llm"))
    text = message.strip()
    cards = resolve_cards(user, character_ids)
    if not text and not images and not files:
        raise HTTPException(400, "消息不能为空")
    saved = await _read_uploads(images, files)
    characters = await asyncio.to_thread(service.register_characters, user, session_id, cards)
    # 校验通过后再占用会话，避免报错留下一直"运行中"的轮次
    try:
        turn = service.claim_turn(user, session, text)
    except service.TurnBusy as exc:
        raise HTTPException(409, str(exc))
    uploads = [await asyncio.to_thread(service.save_upload, user, session_id, data, name) for data, name in saved]
    return _stream(service.start_turn(user, session, text, uploads, skill=skill.strip(), turn=turn,
                                            characters=characters))


@router.post("/turns/{turn_id}/answer")
async def answer(request: Request, turn_id: str, answer: str = Form(""),
                 images: list[UploadFile] = File(default=[]), files: list[UploadFile] = File(default=[])):
    user = _user(request)
    turn = store.get_turn(turn_id, user["id"])
    if not turn:
        raise HTTPException(404, "轮次不存在")
    _user_, session = _session(request, turn["session_id"])
    started = float(turn.get("started_at") or 0)
    if not _v2_new_work_allowed():
        retired_at = store.retirement_time()
        if not (0 < started < retired_at and time.time() < retired_at + V2_ANSWER_GRACE_SECONDS):
            raise HTTPException(410, V2_RETIRED_MESSAGE)
    enforce_user_quota_http(user, action="Agent 继续执行", allow_free_route=has_free_model_route("agent_llm"))
    text = answer.strip()
    if not text and not images and not files:
        raise HTTPException(400, "回答不能为空")
    # 回答时也可以附图片或表格（例如 Agent 问"请提供铺品表"）：先校验，通过后再占用这一轮
    saved = await _read_uploads(images, files)
    if not store.claim_answer(turn_id, user["id"]):
        raise HTTPException(409, "这一轮没有在等待回答")
    uploads = [await asyncio.to_thread(service.save_upload, user, session["id"], data, name) for data, name in saved]
    return _stream(service.resume_turn(user, session, turn, text, claimed=True, uploads=uploads))


@router.post("/turns/{turn_id}/cancel")
def cancel(request: Request, turn_id: str):
    user = _user(request)
    if not store.get_turn(turn_id, user["id"]):
        raise HTTPException(404, "轮次不存在")
    return {"cancelled": service.cancel_turn(turn_id)}

