"""
Photoshop 原生生成式扩展（PS-Expand）异步任务中心与 Worker 反向 WebSocket 调度。

独立路由前缀 `/api/v1/expand/*`，与现有 BFL 扩图（`/ai-image/outpainting`）完全隔离。
"""
from __future__ import annotations

import asyncio
import json
import logging
import math
import re
import secrets
import shutil
import sqlite3
import time
import uuid
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from typing import Any, Iterator, Optional

from fastapi import (
    APIRouter,
    Body,
    File,
    Form,
    Header,
    HTTPException,
    Query,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
)
from fastapi.responses import FileResponse, JSONResponse
import httpx
from PIL import Image, UnidentifiedImageError

from .config import settings
from . import job_store

DB_PATH = Path(settings.ps_expand_db_path) if settings.ps_expand_db_path else (settings.root_dir / "jobs.db")

logger = logging.getLogger("ps_expand")

router = APIRouter(prefix="/api/v1/expand", tags=["ps-expand"])

_VALID_ANCHORS = {
    "center",
    "top",
    "bottom",
    "left",
    "right",
    "top_left",
    "top_right",
    "bottom_left",
    "bottom_right",
}
_VALID_OUTPUT_FORMATS = {"jpg", "jpeg", "png"}
_SAFE_SEGMENT_RE = re.compile(r"^[A-Za-z0-9._-]+$")
_ASPECT_RATIO_RE = re.compile(r"^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$")

_HEARTBEAT_TIMEOUT_SEC = 45.0
_DISCONNECT_GRACE_SEC = 45.0
_SWEEPER_INTERVAL_SEC = 15.0
_PROCESSING_GRACE_SEC = 30.0
_DEFAULT_AVG_DURATION_SEC = 20.0


def _now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def _now_ts() -> float:
    return time.time()


def _expand_storage_root() -> Path:
    root = settings.output_path / "ps-expand"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _task_dir(task_id: str) -> Path:
    if not _SAFE_SEGMENT_RE.match(task_id):
        raise ValueError("Invalid task_id")
    d = _expand_storage_root() / task_id
    d.mkdir(parents=True, exist_ok=True)
    return d


@contextmanager
def _get_conn() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(str(DB_PATH), timeout=30.0)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA busy_timeout=15000")
        yield conn
    except Exception:
        try:
            conn.rollback()
        except Exception:
            pass
        raise
    finally:
        conn.close()


def _record_ps_expand_operation_log(
    conn: sqlite3.Connection,
    *,
    task_id: str,
    status: str,
    duration_ms: Optional[int] = None,
    outputs_count: int = 0,
    requested_variants: int = 3,
    error_code: Optional[str] = None,
    error_message: Optional[str] = None,
) -> None:
    """将 PS 原生扩图任务同步记录到 XLJ Studio 的 operation_logs（供管理后台查询）。"""
    try:
        has_table = conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='operation_logs'"
        ).fetchone()
        if not has_table:
            return
        row = conn.execute(
            "SELECT client_id, client_request_id, spec_json FROM expand_tasks WHERE task_id = ?",
            (task_id,),
        ).fetchone()
        client_id = str(row["client_id"] or "").strip() if row else ""
        client_request_id = str(row["client_request_id"] or "").strip() if row else ""
        spec = {}
        if row and row["spec_json"]:
            try:
                spec = json.loads(row["spec_json"])
            except Exception:
                spec = {}
        record_kind = job_store.classify_ps_expand_record_kind(
            client_id=client_id,
            client_request_id=client_request_id,
            spec=spec,
        )
        if record_kind != "business":
            return
        mode = str(spec.get("mode") or "padding")
        src_w = spec.get("source_width") or 0
        src_h = spec.get("source_height") or 0
        tgt_w = spec.get("target_width") or 0
        tgt_h = spec.get("target_height") or 0
        size_part = f"{src_w}x{src_h}->{tgt_w}x{tgt_h}" if src_w and tgt_w else "unknown"
        dur_part = f" duration={int(duration_ms)}ms" if duration_ms else ""
        err_part = f" error={error_code}" if error_code else ""
        detail = f"task={task_id} mode={mode} status={status} size={size_part} variants={outputs_count}/{requested_variants}{dur_part}{err_part}"
        payload = json.dumps(
            {
                "task_id": task_id,
                "mode": mode,
                "status": status,
                "client_id": client_id,
                "source_width": src_w,
                "source_height": src_h,
                "target_width": tgt_w,
                "target_height": tgt_h,
                "outputs_count": outputs_count,
                "requested_variants": requested_variants,
                "duration_ms": duration_ms,
                "error_code": error_code,
                "error_message": error_message,
            },
            ensure_ascii=False,
        )
        op_uid, op_uname = job_store.ps_expand_operation_log_user(client_id)
        conn.execute(
            "INSERT INTO operation_logs (user_id, username, action, detail, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (
                op_uid,
                op_uname,
                "ps_expand",
                detail,
                payload,
                _now_ts(),
            ),
        )
    except Exception as exc:
        logger.warning("[ps_expand] failed to write operation_logs for %s: %s", task_id, exc)


def init_ps_expand_tables() -> None:
    """初始化 expand_tasks 独立任务表，并在重启时回收遗留的 processing 任务。"""
    with _get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS expand_tasks (
                task_id TEXT PRIMARY KEY,
                status TEXT NOT NULL,
                stage TEXT DEFAULT '',
                client_id TEXT DEFAULT '',
                client_request_id TEXT DEFAULT '',
                worker_id TEXT DEFAULT '',
                input_filename TEXT NOT NULL,
                spec_json TEXT NOT NULL,
                outputs_json TEXT DEFAULT '[]',
                requested_variants INTEGER DEFAULT 3,
                variants_complete INTEGER DEFAULT 1,
                variant_warning TEXT DEFAULT '',
                error_code TEXT,
                error_message TEXT,
                duration_ms INTEGER,
                created_at TEXT NOT NULL,
                started_at REAL,
                finished_at TEXT,
                updated_ts REAL NOT NULL
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_expand_tasks_status_created ON expand_tasks(status, updated_ts)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_expand_tasks_client_status ON expand_tasks(client_id, status)"
        )
        # 兼容已有旧表：按需补齐多变体完整性字段
        existing_cols = {
            row["name"] for row in conn.execute("PRAGMA table_info(expand_tasks)").fetchall()
        }
        if "requested_variants" not in existing_cols:
            conn.execute("ALTER TABLE expand_tasks ADD COLUMN requested_variants INTEGER DEFAULT 3")
        if "variants_complete" not in existing_cols:
            conn.execute("ALTER TABLE expand_tasks ADD COLUMN variants_complete INTEGER DEFAULT 1")
        if "variant_warning" not in existing_cols:
            conn.execute("ALTER TABLE expand_tasks ADD COLUMN variant_warning TEXT DEFAULT ''")
        if "stats_synced" not in existing_cols:
            conn.execute("ALTER TABLE expand_tasks ADD COLUMN stats_synced INTEGER DEFAULT 0")
        if "stats_sync_attempts" not in existing_cols:
            conn.execute("ALTER TABLE expand_tasks ADD COLUMN stats_sync_attempts INTEGER DEFAULT 0")
        if "stats_synced_at" not in existing_cols:
            conn.execute("ALTER TABLE expand_tasks ADD COLUMN stats_synced_at REAL")
        if "stats_sync_error" not in existing_cols:
            conn.execute("ALTER TABLE expand_tasks ADD COLUMN stats_sync_error TEXT DEFAULT ''")
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_expand_tasks_stats_sync ON expand_tasks(stats_synced, status, updated_ts)"
        )
        # 服务重启时，之前处于 processing 的任务视为中断超时，逐条更新并补写操作日志（幂等防重复）
        now_iso = _now_iso()
        now_ts = _now_ts()
        stale_rows = conn.execute(
            "SELECT task_id, requested_variants FROM expand_tasks WHERE status = 'processing'"
        ).fetchall()
        for r in stale_rows:
            restart_msg = "服务端重启，处理中的任务已中断。"
            cur = conn.execute(
                """
                UPDATE expand_tasks
                SET status = 'timeout',
                    stage = '',
                    error_code = 'SERVER_RESTART_INTERRUPTED',
                    error_message = ?,
                    finished_at = ?,
                    updated_ts = ?
                WHERE task_id = ? AND status = 'processing'
                """,
                (restart_msg, now_iso, now_ts, r["task_id"]),
            )
            if cur.rowcount == 1:
                _record_ps_expand_operation_log(
                    conn,
                    task_id=r["task_id"],
                    status="timeout",
                    requested_variants=int(r["requested_variants"] or 3),
                    error_code="SERVER_RESTART_INTERRUPTED",
                    error_message=restart_msg,
                )
        conn.commit()


# ─── 参数校验与几何换算 ──────────────────────────────────


def _split_by_anchor(delta: int, anchor_axis: str) -> tuple[int, int]:
    """根据轴向锚点（start / center / end）把扩展总像素拆成 (before, after)。"""
    if delta <= 0:
        return 0, 0
    if anchor_axis == "start":
        return 0, delta
    if anchor_axis == "end":
        return delta, 0
    before = delta // 2
    return before, delta - before


def _anchor_axes(anchor: str) -> tuple[str, str]:
    """返回 (horizontal_axis, vertical_axis)，取值为 start / center / end。"""
    h = "center"
    v = "center"
    if "left" in anchor:
        h = "start"
    elif "right" in anchor:
        h = "end"
    if "top" in anchor:
        v = "start"
    elif "bottom" in anchor:
        v = "end"
    return h, v


def normalize_expand_spec(raw_spec: dict[str, Any], orig_w: int, orig_h: int) -> dict[str, Any]:
    """校验并统一换算任务参数（支持扩图 padding/target_size/aspect_ratio、局部生成/移除 generative_fill、生成式放大 generative_upscale）。"""
    if orig_w <= 0 or orig_h <= 0:
        raise HTTPException(
            status_code=400,
            detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "原图尺寸非法。"},
        )

    mode = str(raw_spec.get("mode") or "padding").strip().lower()
    output_format = str(raw_spec.get("output_format") or "jpg").strip().lower()
    if output_format == "jpeg":
        output_format = "jpg"
    if output_format not in _VALID_OUTPUT_FORMATS:
        output_format = "jpg"

    try:
        quality = max(1, min(100, int(raw_spec.get("quality", 92))))
    except (TypeError, ValueError):
        quality = 92

    max_side = max(512, int(settings.ps_expand_max_side or 6000))

    def _finalize(normalized: dict) -> dict:
        raw_kind = str(raw_spec.get("record_kind") or raw_spec.get("task_kind") or "").strip().lower()
        if raw_kind in {"business", "probe", "test"}:
            normalized["record_kind"] = raw_kind
        if raw_spec.get("is_probe"):
            normalized["is_probe"] = True
        if raw_spec.get("is_test"):
            normalized["is_test"] = True
        return normalized

    # ── 局部生成 / 移除（选区 in_painting，画布尺寸不变，依赖客户端上传的选区蒙版 mask PNG）──
    if mode == "generative_fill":
        if orig_w > max_side or orig_h > max_side:
            raise HTTPException(
                status_code=400,
                detail={
                    "error_code": "INVALID_EXPAND_SPEC",
                    "error_message": f"原图尺寸 {orig_w}x{orig_h} 超过上限 {max_side}px。",
                },
            )
        try:
            feather_px = max(0, min(20, int(raw_spec.get("feather_px", 0))))
        except (TypeError, ValueError):
            feather_px = 0
        return _finalize({
            "mode": "generative_fill",
            "source_width": orig_w,
            "source_height": orig_h,
            "target_width": orig_w,
            "target_height": orig_h,
            "padding": {"top": 0, "right": 0, "bottom": 0, "left": 0},
            "feather_px": feather_px,
            "prompt": str(raw_spec.get("prompt") or "").strip(),
            "return_all_variants": bool(raw_spec.get("return_all_variants", True)),
            "output_format": output_format,
            "quality": quality,
        })

    # ── 生成式放大（Generative Upscale，2x / 4x，返回单张高清图）──
    if mode == "generative_upscale":
        try:
            scale = int(raw_spec.get("scale", 2))
        except (TypeError, ValueError):
            scale = 0
        if scale not in (2, 4):
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "生成式放大仅支持 2x 或 4x 倍率。"},
            )
        target_w = orig_w * scale
        target_h = orig_h * scale
        upscale_max_side = max(max_side, 8192)
        if target_w > upscale_max_side or target_h > upscale_max_side:
            raise HTTPException(
                status_code=400,
                detail={
                    "error_code": "INVALID_EXPAND_SPEC",
                    "error_message": f"放大后尺寸 {target_w}x{target_h} 超过上限 {upscale_max_side}px。",
                },
            )
        return _finalize({
            "mode": "generative_upscale",
            "scale": scale,
            "source_width": orig_w,
            "source_height": orig_h,
            "target_width": target_w,
            "target_height": target_h,
            "padding": {"top": 0, "right": 0, "bottom": 0, "left": 0},
            "prompt": "",
            "return_all_variants": False,
            "output_format": output_format,
            "quality": quality,
        })

    anchor = str(raw_spec.get("anchor") or "center").strip().lower()
    if mode == "target_size" and isinstance(raw_spec.get("target_size"), dict):
        anchor = str(raw_spec["target_size"].get("anchor") or anchor).strip().lower()
    if anchor not in _VALID_ANCHORS:
        raise HTTPException(
            status_code=400,
            detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": f"不支持的锚点值：{anchor}"},
        )

    pad_top = pad_right = pad_bottom = pad_left = 0

    if mode == "padding":
        pad = raw_spec.get("padding")
        if not isinstance(pad, dict):
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "padding 模式缺少 padding 对象。"},
            )
        try:
            pad_top = int(pad.get("top", 0))
            pad_right = int(pad.get("right", 0))
            pad_bottom = int(pad.get("bottom", 0))
            pad_left = int(pad.get("left", 0))
        except (TypeError, ValueError):
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "padding 必须为非负整数。"},
            )
        if min(pad_top, pad_right, pad_bottom, pad_left) < 0:
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "padding 不能为负数。"},
            )

    elif mode == "target_size":
        ts = raw_spec.get("target_size")
        if not isinstance(ts, dict):
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "target_size 模式缺少 target_size 对象。"},
            )
        try:
            tw = int(ts.get("width", 0))
            th = int(ts.get("height", 0))
        except (TypeError, ValueError):
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "目标宽高必须为整数。"},
            )
        if tw < orig_w or th < orig_h:
            raise HTTPException(
                status_code=400,
                detail={
                    "error_code": "INVALID_EXPAND_SPEC",
                    "error_message": f"目标尺寸 {tw}x{th} 不能小于原图 {orig_w}x{orig_h}。",
                },
            )
        h_axis, v_axis = _anchor_axes(anchor)
        pad_left, pad_right = _split_by_anchor(tw - orig_w, h_axis)
        pad_top, pad_bottom = _split_by_anchor(th - orig_h, v_axis)

    elif mode == "aspect_ratio":
        ratio_str = str(raw_spec.get("aspect_ratio") or "").strip()
        m = _ASPECT_RATIO_RE.match(ratio_str)
        if not m:
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": f"非法的画幅比例：{ratio_str}"},
            )
        rw, rh = float(m.group(1)), float(m.group(2))
        if rw <= 0 or rh <= 0:
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "画幅比例必须大于 0。"},
            )
        target_ratio = rw / rh
        orig_ratio = orig_w / orig_h
        if target_ratio > orig_ratio:
            tw = max(orig_w, int(math.ceil(orig_h * target_ratio)))
            th = orig_h
        else:
            tw = orig_w
            th = max(orig_h, int(math.ceil(orig_w / target_ratio)))
        h_axis, v_axis = _anchor_axes(anchor)
        pad_left, pad_right = _split_by_anchor(tw - orig_w, h_axis)
        pad_top, pad_bottom = _split_by_anchor(th - orig_h, v_axis)

    else:
        raise HTTPException(
            status_code=400,
            detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": f"不支持的任务模式：{mode}"},
        )

    if (pad_top + pad_right + pad_bottom + pad_left) <= 0:
        raise HTTPException(
            status_code=400,
            detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "至少需要向一个方向扩展大于 0 像素。"},
        )

    target_w = orig_w + pad_left + pad_right
    target_h = orig_h + pad_top + pad_bottom
    if target_w > max_side or target_h > max_side:
        raise HTTPException(
            status_code=400,
            detail={
                "error_code": "INVALID_EXPAND_SPEC",
                "error_message": f"目标尺寸 {target_w}x{target_h} 超过上限 {max_side}px。",
            },
        )

    return _finalize({
        "mode": mode,
        "source_width": orig_w,
        "source_height": orig_h,
        "target_width": target_w,
        "target_height": target_h,
        "padding": {
            "top": pad_top,
            "right": pad_right,
            "bottom": pad_bottom,
            "left": pad_left,
        },
        "prompt": str(raw_spec.get("prompt") or "").strip(),
        "return_all_variants": bool(raw_spec.get("return_all_variants", True)),
        "output_format": output_format,
        "quality": quality,
    })


# ─── Worker 反向 WebSocket 调度中心 ──────────────────────


@dataclass
class ConnectedWorker:
    worker_id: str
    websocket: WebSocket
    hello_received: bool = False
    ps_version: str = ""
    worker_version: str = ""
    exec_mode: str = "cep"
    busy: bool = False
    paused: bool = False
    quarantined: bool = False
    current_task_id: Optional[str] = None
    last_heartbeat_ts: float = field(default_factory=_now_ts)
    last_heartbeat_iso: str = field(default_factory=_now_iso)


class ExpandCoordinator:
    def __init__(self) -> None:
        self._workers: dict[str, ConnectedWorker] = {}
        self._disconnected_at: dict[str, float] = {}
        self._lock = asyncio.Lock()
        self._sweeper_task: Optional[asyncio.Task] = None
        self._stats_sync_loop_task: Optional[asyncio.Task] = None

    def start(self) -> None:
        if self._sweeper_task is None or self._sweeper_task.done():
            self._sweeper_task = asyncio.create_task(self._sweeper_loop())
        if self._stats_sync_loop_task is None or self._stats_sync_loop_task.done():
            self._stats_sync_loop_task = asyncio.create_task(self._stats_sync_loop())

    async def stop(self) -> None:
        bg_tasks = [
            t for t in (self._sweeper_task, self._stats_sync_loop_task)
            if t is not None and not t.done()
        ]
        for t in bg_tasks:
            t.cancel()
        if bg_tasks:
            await asyncio.gather(*bg_tasks, return_exceptions=True)
        self._sweeper_task = None
        self._stats_sync_loop_task = None
        async with self._lock:
            workers = list(self._workers.values())
            self._workers.clear()
        for w in workers:
            try:
                await w.websocket.close(code=1001)
            except Exception:
                pass

    def _is_worker_alive(self, worker: ConnectedWorker) -> bool:
        return (_now_ts() - worker.last_heartbeat_ts) <= _HEARTBEAT_TIMEOUT_SEC

    async def register_worker(self, worker_id: str, websocket: WebSocket) -> ConnectedWorker:
        old_worker: Optional[ConnectedWorker] = None
        async with self._lock:
            old_worker = self._workers.get(worker_id)
            self._disconnected_at.pop(worker_id, None)
            worker = ConnectedWorker(worker_id=worker_id, websocket=websocket)
            self._workers[worker_id] = worker
        if old_worker is not None:
            logger.info("[ps_expand] replacing stale worker connection: %s", worker_id)
            try:
                await old_worker.websocket.close(code=4001, reason="Replaced by new worker connection")
            except Exception:
                pass
        return worker

    async def unregister_worker(self, worker_id: str, websocket: WebSocket) -> None:
        in_flight_task_id: Optional[str] = None
        async with self._lock:
            current = self._workers.get(worker_id)
            if current and current.websocket is websocket:
                in_flight_task_id = current.current_task_id
                del self._workers[worker_id]
                self._disconnected_at[worker_id] = _now_ts()
        if in_flight_task_id:
            # 短暂网络抖动不会中断 PS 原生生成：保留 processing 状态等待宽限期内重连交付结果，超时由 sweeper 回收
            logger.warning(
                "[ps_expand] worker %s disconnected during task %s; keeping processing within grace window",
                worker_id,
                in_flight_task_id,
            )

    def get_worker_status(self) -> dict[str, Any]:
        alive = [w for w in self._workers.values() if self._is_worker_alive(w)]
        primary = alive[0] if alive else None
        queue_len, avg_sec = self._query_queue_metrics()
        return {
            "online": primary is not None,
            "busy": bool(primary and (primary.busy or primary.quarantined)),
            "paused": bool(primary and primary.paused),
            "quarantined": bool(primary and primary.quarantined),
            "worker_count": len(alive),
            "ps_version": primary.ps_version if primary else "",
            "worker_version": primary.worker_version if primary else "",
            "current_task_id": primary.current_task_id if primary else None,
            "queue_length": queue_len,
            "avg_duration_sec": avg_sec,
            "last_heartbeat_at": primary.last_heartbeat_iso if primary else None,
        }

    def _query_queue_metrics(self) -> tuple[int, float]:
        with _get_conn() as conn:
            row = conn.execute("SELECT COUNT(*) AS cnt FROM expand_tasks WHERE status = 'queued'").fetchone()
            queue_len = int(row["cnt"]) if row else 0
            avg_row = conn.execute(
                """
                SELECT AVG(duration_ms) AS avg_ms
                FROM (
                    SELECT duration_ms FROM expand_tasks
                    WHERE status = 'succeeded' AND duration_ms IS NOT NULL AND duration_ms > 0
                    ORDER BY updated_ts DESC LIMIT 20
                )
                """
            ).fetchone()
            avg_ms = float(avg_row["avg_ms"]) if (avg_row and avg_row["avg_ms"]) else 0.0
        avg_sec = round(avg_ms / 1000.0, 1) if avg_ms > 0 else _DEFAULT_AVG_DURATION_SEC
        return queue_len, max(5.0, min(120.0, avg_sec))

    async def dispatch_next(self) -> bool:
        """若存在已完成握手、空闲、未暂停且未隔离的在线 Worker，从队列原子领取最早的 1 条任务并下发。"""
        async with self._lock:
            idle_worker = None
            for w in self._workers.values():
                if (
                    w.hello_received
                    and self._is_worker_alive(w)
                    and not w.busy
                    and not w.paused
                    and not w.quarantined
                ):
                    idle_worker = w
                    break
            if idle_worker is None:
                return False

            task_row = self._claim_next_queued_task(idle_worker.worker_id)
            if task_row is None:
                return False

            task_id = task_row["task_id"]
            spec = json.loads(task_row["spec_json"])
            input_filename = task_row["input_filename"]
            idle_worker.busy = True
            idle_worker.current_task_id = task_id

            payload = {
                "type": "task.assign",
                "task_id": task_id,
                "image_url": f"/api/v1/expand/internal/input/{task_id}/{input_filename}",
                "upload_url": "/api/v1/expand/internal/upload",
                "spec": spec,
                "timeout_sec": max(30, int(settings.ps_expand_task_timeout_seconds or 90)),
            }
            mask_filename = str(spec.get("mask_filename") or "").strip()
            if mask_filename and _SAFE_SEGMENT_RE.match(mask_filename):
                payload["mask_url"] = f"/api/v1/expand/internal/input/{task_id}/{mask_filename}"

            try:
                await idle_worker.websocket.send_json(payload)
                logger.info("[ps_expand] dispatched task %s to worker %s", task_id, idle_worker.worker_id)
                return True
            except Exception as exc:
                logger.error("[ps_expand] failed to send task %s to worker %s: %s", task_id, idle_worker.worker_id, exc)
                idle_worker.busy = False
                idle_worker.current_task_id = None
                self._requeue_task(task_id)
                return False

    def _claim_next_queued_task(self, worker_id: str) -> Optional[sqlite3.Row]:
        now_ts = _now_ts()
        with _get_conn() as conn:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute(
                """
                SELECT * FROM expand_tasks
                WHERE status = 'queued'
                ORDER BY updated_ts ASC, rowid ASC
                LIMIT 1
                """
            ).fetchone()
            if not row:
                conn.rollback()
                return None
            cur = conn.execute(
                """
                UPDATE expand_tasks
                SET status = 'processing',
                    stage = 'downloading',
                    worker_id = ?,
                    started_at = ?,
                    updated_ts = ?
                WHERE task_id = ? AND status = 'queued'
                """,
                (worker_id, now_ts, now_ts, row["task_id"]),
            )
            if cur.rowcount != 1:
                conn.rollback()
                return None
            conn.commit()
            return row

    def _requeue_task(self, task_id: str) -> None:
        with _get_conn() as conn:
            conn.execute(
                """
                UPDATE expand_tasks
                SET status = 'queued', stage = '', worker_id = '', started_at = NULL, updated_ts = ?
                WHERE task_id = ? AND status = 'processing'
                """,
                (_now_ts(), task_id),
            )
            conn.commit()

    def _mark_task_timeout(self, task_id: str, message: str, error_code: str = "PS_EXEC_TIMEOUT") -> None:
        with _get_conn() as conn:
            cur = conn.execute(
                """
                UPDATE expand_tasks
                SET status = 'timeout',
                    stage = '',
                    error_code = ?,
                    error_message = ?,
                    finished_at = ?,
                    updated_ts = ?
                WHERE task_id = ? AND status = 'processing'
                """,
                (error_code, message, _now_iso(), _now_ts(), task_id),
            )
            if cur.rowcount == 1:
                row = conn.execute(
                    "SELECT requested_variants FROM expand_tasks WHERE task_id = ?",
                    (task_id,),
                ).fetchone()
                _record_ps_expand_operation_log(
                    conn,
                    task_id=task_id,
                    status="timeout",
                    requested_variants=int((row["requested_variants"] if row else 3) or 3),
                    error_code=error_code,
                    error_message=message,
                )
            conn.commit()

    def _mark_worker_stale_processing_timeout(
        self,
        worker_id: str,
        message: str,
        error_code: str = "WORKER_RESTART_INTERRUPTED",
    ) -> None:
        with _get_conn() as conn:
            stale_rows = conn.execute(
                "SELECT task_id, requested_variants FROM expand_tasks WHERE worker_id = ? AND status = 'processing'",
                (worker_id,),
            ).fetchall()
            now_iso = _now_iso()
            now_ts = _now_ts()
            for r in stale_rows:
                cur = conn.execute(
                    """
                    UPDATE expand_tasks
                    SET status = 'timeout',
                        stage = '',
                        error_code = ?,
                        error_message = ?,
                        finished_at = ?,
                        updated_ts = ?
                    WHERE task_id = ? AND status = 'processing'
                    """,
                    (error_code, message, now_iso, now_ts, r["task_id"]),
                )
                if cur.rowcount == 1:
                    _record_ps_expand_operation_log(
                        conn,
                        task_id=r["task_id"],
                        status="timeout",
                        requested_variants=int(r["requested_variants"] or 3),
                        error_code=error_code,
                        error_message=message,
                    )
            conn.commit()

    async def handle_worker_message(self, worker: ConnectedWorker, data: dict[str, Any]) -> None:
        msg_type = str(data.get("type") or "").strip()
        worker.last_heartbeat_ts = _now_ts()
        worker.last_heartbeat_iso = _now_iso()

        if msg_type == "worker.hello":
            worker.hello_received = True
            worker.ps_version = str(data.get("ps_version") or "")
            worker.worker_version = str(data.get("worker_version") or "")
            worker.exec_mode = str(data.get("exec_mode") or "cep")
            worker.paused = bool(data.get("paused", False))
            worker.quarantined = bool(data.get("quarantined", False))
            worker.busy = bool(data.get("busy", False)) or worker.quarantined
            reported_task_id = str(data.get("current_task_id") or "").strip()
            worker.current_task_id = reported_task_id or None
            logger.info(
                "[ps_expand] worker hello: id=%s ps=%s ver=%s busy=%s paused=%s quarantined=%s task=%s",
                worker.worker_id,
                worker.ps_version,
                worker.worker_version,
                worker.busy,
                worker.paused,
                worker.quarantined,
                worker.current_task_id,
            )
            # 若 Worker 重连后明确上报空闲且未隔离（说明 PS 已重启，原执行任务已中断），回收其遗留 processing 任务
            if not worker.busy and not worker.quarantined:
                self._mark_worker_stale_processing_timeout(
                    worker.worker_id,
                    "订阅机已重启，中断的任务已超时，请重新提交。",
                )
            if not worker.busy and not worker.paused and not worker.quarantined:
                await self.dispatch_next()
            return

        if msg_type == "task.rejected":
            task_id = str(data.get("task_id") or "")
            reason = str(data.get("reason") or "busy")
            worker.paused = bool(data.get("paused", worker.paused))
            worker.quarantined = bool(data.get("quarantined", worker.quarantined))
            worker.busy = bool(data.get("busy", True)) or worker.quarantined
            reported_task_id = str(data.get("current_task_id") or "").strip()
            worker.current_task_id = reported_task_id or None
            logger.warning(
                "[ps_expand] worker %s rejected task %s (reason=%s); requeuing",
                worker.worker_id,
                task_id,
                reason,
            )
            if task_id:
                self._requeue_task(task_id)
            return

        if msg_type == "ping":
            reported_busy = bool(data.get("busy", False))
            reported_quarantined = bool(data.get("quarantined", False))
            worker.paused = bool(data.get("paused", False))
            if reported_quarantined:
                worker.quarantined = True
                worker.busy = True
            elif not reported_busy:
                # Worker 确认原生执行已彻底结束（或重启后恢复空闲）才解除隔离
                if worker.quarantined:
                    logger.info("[ps_expand] worker %s recovered from quarantine", worker.worker_id)
                worker.quarantined = False
                if worker.busy and worker.current_task_id:
                    stale_id = worker.current_task_id
                    worker.busy = False
                    worker.current_task_id = None
                    self._mark_task_timeout(stale_id, "订阅机状态重置，任务已中断。", error_code="WORKER_STATE_RESET")
                else:
                    worker.busy = False
                    worker.current_task_id = None
            try:
                await worker.websocket.send_json({"type": "pong", "ts": int(_now_ts())})
            except Exception:
                pass
            if not worker.busy and not worker.paused and not worker.quarantined:
                await self.dispatch_next()
            return

        if msg_type == "task.progress":
            task_id = str(data.get("task_id") or "")
            stage = str(data.get("stage") or "expanding")
            if task_id:
                with _get_conn() as conn:
                    conn.execute(
                        "UPDATE expand_tasks SET stage = ?, updated_ts = ? WHERE task_id = ? AND status = 'processing'",
                        (stage, _now_ts(), task_id),
                    )
                    conn.commit()
            return

        if msg_type == "task.result":
            task_id = str(data.get("task_id") or "")
            outputs = data.get("outputs") if isinstance(data.get("outputs"), list) else []
            duration_ms = int(data.get("duration_ms") or 0)
            requested_variants = max(1, int(data.get("requested_variants") or (3 if len(outputs) > 1 else 1)))
            if "requested_variants" not in data and task_id:
                with _get_conn() as conn:
                    spec_row = conn.execute(
                        "SELECT requested_variants FROM expand_tasks WHERE task_id = ?",
                        (task_id,),
                    ).fetchone()
                    if spec_row and spec_row["requested_variants"]:
                        requested_variants = int(spec_row["requested_variants"])
            variants_complete = bool(data.get("variants_complete", len(outputs) >= requested_variants))
            if len(outputs) < requested_variants:
                variants_complete = False
            variant_warning = str(data.get("variant_warning") or "").strip()
            if not variants_complete and not variant_warning:
                variant_warning = f"仅生成 {len(outputs)}/{requested_variants} 个变体（当前 Photoshop 版本暂不支持自动切换多变体）。"
            ack_payload: dict[str, Any] = {
                "type": "task.ack",
                "task_id": task_id,
                "accepted": False,
                "status": "not_found",
                "reason": "task_id_missing",
            }
            if task_id:
                with _get_conn() as conn:
                    cur = conn.execute(
                        """
                        UPDATE expand_tasks
                        SET status = 'succeeded',
                            stage = 'done',
                            outputs_json = ?,
                            requested_variants = ?,
                            variants_complete = ?,
                            variant_warning = ?,
                            duration_ms = ?,
                            error_code = NULL,
                            error_message = NULL,
                            finished_at = ?,
                            updated_ts = ?
                        WHERE task_id = ? AND status = 'processing' AND worker_id = ?
                        """,
                        (
                            json.dumps(outputs, ensure_ascii=False),
                            requested_variants,
                            1 if variants_complete else 0,
                            variant_warning,
                            duration_ms,
                            _now_iso(),
                            _now_ts(),
                            task_id,
                            worker.worker_id,
                        ),
                    )
                    if cur.rowcount == 1:
                        _record_ps_expand_operation_log(
                            conn,
                            task_id=task_id,
                            status="succeeded",
                            duration_ms=duration_ms,
                            outputs_count=len(outputs),
                            requested_variants=requested_variants,
                        )
                        conn.commit()
                        ack_payload = {
                            "type": "task.ack",
                            "task_id": task_id,
                            "accepted": True,
                            "status": "succeeded",
                        }
                    else:
                        row = conn.execute(
                            "SELECT status, worker_id FROM expand_tasks WHERE task_id = ?",
                            (task_id,),
                        ).fetchone()
                        if not row:
                            ack_payload = {
                                "type": "task.ack",
                                "task_id": task_id,
                                "accepted": False,
                                "status": "not_found",
                                "reason": "task_not_found",
                            }
                        elif row["status"] == "succeeded" and row["worker_id"] == worker.worker_id:
                            ack_payload = {
                                "type": "task.ack",
                                "task_id": task_id,
                                "accepted": True,
                                "idempotent": True,
                                "status": "succeeded",
                            }
                        else:
                            ack_payload = {
                                "type": "task.ack",
                                "task_id": task_id,
                                "accepted": False,
                                "status": str(row["status"]),
                                "reason": "task_not_processing_or_owner_mismatch",
                            }
            if worker.current_task_id == task_id:
                worker.busy = False
                worker.current_task_id = None
            try:
                await worker.websocket.send_json(ack_payload)
            except Exception:
                pass
            _schedule_stats_sync()
            await self.dispatch_next()
            return

        if msg_type == "task.error":
            task_id = str(data.get("task_id") or "")
            error_code = str(data.get("error_code") or "PS_EXEC_FAILED")
            error_message = str(data.get("error_message") or "Photoshop 执行失败。")
            next_status = "timeout" if error_code == "PS_EXEC_TIMEOUT" else "failed"
            should_quarantine = (error_code == "PS_EXEC_TIMEOUT") or bool(data.get("quarantined", False))
            logger.error(
                "[ps_expand] task %s %s on worker %s [%s]: %s",
                task_id,
                next_status,
                worker.worker_id,
                error_code,
                error_message,
            )
            err_ack_payload: dict[str, Any] = {
                "type": "task.ack",
                "task_id": task_id,
                "accepted": False,
                "status": "not_found",
                "reason": "task_id_missing",
            }
            if task_id:
                with _get_conn() as conn:
                    cur = conn.execute(
                        """
                        UPDATE expand_tasks
                        SET status = ?,
                            stage = '',
                            error_code = ?,
                            error_message = ?,
                            finished_at = ?,
                            updated_ts = ?
                        WHERE task_id = ? AND status = 'processing' AND worker_id = ?
                        """,
                        (next_status, error_code, error_message, _now_iso(), _now_ts(), task_id, worker.worker_id),
                    )
                    if cur.rowcount == 1:
                        _record_ps_expand_operation_log(
                            conn,
                            task_id=task_id,
                            status=next_status,
                            error_code=error_code,
                            error_message=error_message,
                        )
                        conn.commit()
                        err_ack_payload = {
                            "type": "task.ack",
                            "task_id": task_id,
                            "accepted": True,
                            "status": next_status,
                        }
                    else:
                        row = conn.execute(
                            "SELECT status, worker_id FROM expand_tasks WHERE task_id = ?",
                            (task_id,),
                        ).fetchone()
                        if not row:
                            err_ack_payload = {
                                "type": "task.ack",
                                "task_id": task_id,
                                "accepted": False,
                                "status": "not_found",
                                "reason": "task_not_found",
                            }
                        elif row["status"] == next_status and row["worker_id"] == worker.worker_id:
                            err_ack_payload = {
                                "type": "task.ack",
                                "task_id": task_id,
                                "accepted": True,
                                "idempotent": True,
                                "status": next_status,
                            }
                        else:
                            err_ack_payload = {
                                "type": "task.ack",
                                "task_id": task_id,
                                "accepted": False,
                                "status": str(row["status"]),
                                "reason": "task_not_processing_or_owner_mismatch",
                            }
            try:
                await worker.websocket.send_json(err_ack_payload)
            except Exception:
                pass
            _schedule_stats_sync()
            if should_quarantine:
                # 软超时不代表 Photoshop 原生动作已退出：隔离 Worker，禁止继续派单，等待原生完成或 Watchdog 重启恢复
                worker.quarantined = True
                worker.busy = True
                logger.warning(
                    "[ps_expand] worker %s quarantined after %s on task %s; pausing dispatch until recovery",
                    worker.worker_id,
                    error_code,
                    task_id,
                )
                return
            if worker.current_task_id == task_id:
                worker.busy = False
                worker.current_task_id = None
            await self.dispatch_next()
            return

    async def _sweeper_loop(self) -> None:
        while True:
            try:
                await asyncio.sleep(_SWEEPER_INTERVAL_SEC)
                await self.sweep_once()
            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.warning("[ps_expand] sweeper error: %s", exc)

    async def _stats_sync_loop(self) -> None:
        """独立后台统计同步循环：断线补传与历史回填均在此执行，绝不阻塞超时巡检循环。"""
        interval = max(5.0, float(settings.ps_expand_stats_sync_interval_seconds or 30))
        while True:
            try:
                if _resolve_stats_sync_url():
                    await sync_pending_expand_stats()
                await asyncio.sleep(interval)
            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.warning("[ps_expand] stats sync loop error: %s", exc)
                try:
                    await asyncio.sleep(interval)
                except asyncio.CancelledError:
                    break

    async def sweep_once(self) -> None:
        now = _now_ts()
        timeout_limit = max(30, int(settings.ps_expand_task_timeout_seconds or 90)) + _PROCESSING_GRACE_SEC

        # 1. 踢掉心跳超时的僵尸 Worker
        stale_workers: list[ConnectedWorker] = []
        async with self._lock:
            for wid, w in list(self._workers.items()):
                if not self._is_worker_alive(w):
                    stale_workers.append(w)
                    del self._workers[wid]
        for w in stale_workers:
            logger.warning("[ps_expand] worker heartbeat timeout, dropping: %s", w.worker_id)
            if w.current_task_id:
                self._mark_task_timeout(
                    w.current_task_id,
                    "订阅机心跳超时，任务已自动终止。",
                    error_code="WORKER_HEARTBEAT_TIMEOUT",
                )
            try:
                await w.websocket.close(code=4002, reason="Heartbeat timeout")
            except Exception:
                pass

        # 2. 扫描执行超时或断线超过宽限期的孤儿 processing 任务
        timed_out_entries: list[tuple[str, str, str]] = []
        async with self._lock:
            connected_ids = set(self._workers.keys())
            disconnected_snapshot = dict(self._disconnected_at)
        with _get_conn() as conn:
            rows = conn.execute(
                "SELECT task_id, worker_id, started_at FROM expand_tasks WHERE status = 'processing'"
            ).fetchall()
            for r in rows:
                started = float(r["started_at"] or 0.0)
                wid = str(r["worker_id"] or "")
                if started and (now - started) > timeout_limit:
                    timed_out_entries.append((r["task_id"], "PS_EXEC_TIMEOUT", "任务执行超时，订阅机正在恢复。"))
                elif wid and wid not in connected_ids:
                    disc_ts = disconnected_snapshot.get(wid, started)
                    if disc_ts and (now - disc_ts) > _DISCONNECT_GRACE_SEC:
                        timed_out_entries.append((r["task_id"], "WORKER_DISCONNECT_TIMEOUT", "订阅机断线超过宽限期，任务已中断。"))

        for tid, err_code, err_msg in timed_out_entries:
            logger.warning("[ps_expand] task %s timed out (%s), marking timeout and quarantining worker", tid, err_code)
            self._mark_task_timeout(tid, err_msg, error_code=err_code)
            async with self._lock:
                for w in self._workers.values():
                    if w.current_task_id == tid:
                        w.quarantined = True
                        w.busy = True

        if timed_out_entries:
            _schedule_stats_sync()
            await self.dispatch_next()

        # 3. 清理过期临时目录
        retention_sec = max(1, int(settings.ps_expand_file_retention_hours or 24)) * 3600
        root = _expand_storage_root()
        for entry in root.iterdir():
            if not entry.is_dir():
                continue
            try:
                age = now - entry.stat().st_mtime
                if age > retention_sec:
                    shutil.rmtree(entry, ignore_errors=True)
            except Exception:
                pass


coordinator = ExpandCoordinator()


# ─── 跨进程统计同步（8035 独立库 -> 8000 主库，断线补传 + 历史回填 + 幂等去重） ──

_stats_sync_lock: Optional[asyncio.Lock] = None
_stats_sync_lock_loop: Optional[asyncio.AbstractEventLoop] = None
_stats_sync_task: Optional[asyncio.Task] = None


def _get_stats_sync_lock() -> asyncio.Lock:
    global _stats_sync_lock, _stats_sync_lock_loop
    loop = asyncio.get_running_loop()
    if _stats_sync_lock is None or _stats_sync_lock_loop is not loop:
        _stats_sync_lock = asyncio.Lock()
        _stats_sync_lock_loop = loop
    return _stats_sync_lock


def _resolve_stats_sync_url() -> str:
    raw = str(settings.ps_expand_stats_sync_url or "").strip().rstrip("/")
    if not raw:
        return ""
    if raw.endswith("/stats-sync"):
        return raw
    if raw.endswith("/api/v1/expand/internal"):
        return f"{raw}/stats-sync"
    if raw.endswith("/api/v1/expand"):
        return f"{raw}/internal/stats-sync"
    return f"{raw}/api/v1/expand/internal/stats-sync"


def _resolve_stats_sync_secret() -> str:
    return str(settings.ps_expand_stats_sync_secret or settings.ps_expand_worker_secret or "").strip()


def _verify_stats_sync_secret(token: Optional[str]) -> None:
    expected = _resolve_stats_sync_secret()
    if not expected:
        raise HTTPException(
            status_code=503,
            detail={
                "error_code": "PS_EXPAND_SYNC_DISABLED",
                "error_message": "未配置 PS_EXPAND_STATS_SYNC_SECRET（或 PS_EXPAND_WORKER_SECRET），统计同步接口已禁用。",
            },
        )
    if not token or not secrets.compare_digest(token.strip(), expected):
        raise HTTPException(
            status_code=401,
            detail={"error_code": "UNAUTHORIZED", "error_message": "无效的统计同步令牌。"},
        )


def _row_to_stats_sync_record(row: sqlite3.Row) -> dict[str, Any]:
    spec: dict[str, Any] = {}
    if row["spec_json"]:
        try:
            spec = json.loads(row["spec_json"])
        except Exception:
            spec = {}
    outputs: list[Any] = []
    if row["outputs_json"]:
        try:
            outputs = json.loads(row["outputs_json"])
        except Exception:
            outputs = []
    updated_ts = float(row["updated_ts"] or _now_ts())
    created_at = str(row["created_at"] or "")
    finished_at = str(row["finished_at"] or "")
    created_ts = job_store._parse_iso_ts(created_at, updated_ts)
    finished_ts = job_store._parse_iso_ts(finished_at, updated_ts) if finished_at else updated_ts
    client_id = str(row["client_id"] or "").strip()
    client_request_id = str(row["client_request_id"] or "").strip()
    record_kind = job_store.classify_ps_expand_record_kind(
        client_id=client_id,
        client_request_id=client_request_id,
        spec=spec,
    )
    return {
        "task_id": str(row["task_id"]),
        "status": str(row["status"]),
        "record_kind": record_kind,
        "client_id": client_id,
        "client_request_id": client_request_id,
        "worker_id": str(row["worker_id"] or ""),
        "source_width": int(spec.get("source_width") or 0),
        "source_height": int(spec.get("source_height") or 0),
        "target_width": int(spec.get("target_width") or 0),
        "target_height": int(spec.get("target_height") or 0),
        "requested_variants": int(row["requested_variants"] or 3),
        "outputs_count": len(outputs),
        "variants_complete": bool(row["variants_complete"]) if row["variants_complete"] is not None else True,
        "variant_warning": str(row["variant_warning"] or ""),
        "duration_ms": int(row["duration_ms"] or 0),
        "error_code": str(row["error_code"] or ""),
        "error_message": str(row["error_message"] or ""),
        "created_at": created_at,
        "created_ts": created_ts,
        "finished_at": finished_at,
        "finished_ts": finished_ts,
        "updated_ts": updated_ts,
    }


async def sync_pending_expand_stats(
    *,
    batch_size: int = 100,
    max_batches: int = 10,
    force_backfill: bool = False,
    http_transport: Optional[httpx.AsyncBaseTransport] = None,
) -> dict[str, Any]:
    """将本库未同步的终态扩图记录批量推送到主服务（8000）；任何失败均吞掉并保留待重试，绝不影响扩图主流程。"""
    sync_url = _resolve_stats_sync_url()
    if not sync_url:
        return {"synced": 0, "failed": 0, "remaining": 0, "skipped": True}

    sync_secret = _resolve_stats_sync_secret()
    if not sync_secret:
        logger.warning("[ps_expand] stats sync skipped: PS_EXPAND_STATS_SYNC_SECRET not configured")
        return {"synced": 0, "failed": 0, "remaining": 0, "skipped": True, "reason": "missing_secret"}

    if force_backfill:
        try:
            with _get_conn() as conn:
                conn.execute(
                    """
                    UPDATE expand_tasks
                    SET stats_synced = 0
                    WHERE status IN ('succeeded', 'failed', 'timeout', 'cancelled')
                    """
                )
                conn.commit()
        except Exception as exc:
            logger.warning("[ps_expand] stats force backfill reset failed: %s", exc)
            return {"synced": 0, "failed": 0, "remaining": 0, "error": str(exc)}

    total_synced = 0
    total_failed = 0
    last_error = ""

    lock = _get_stats_sync_lock()
    async with lock:
        client_kwargs: dict[str, Any] = {"timeout": 10.0}
        if http_transport is not None:
            client_kwargs["transport"] = http_transport
        try:
            async with httpx.AsyncClient(**client_kwargs) as client:
                for _ in range(max(1, int(max_batches))):
                    with _get_conn() as conn:
                        rows = conn.execute(
                            """
                            SELECT * FROM expand_tasks
                            WHERE status IN ('succeeded', 'failed', 'timeout', 'cancelled')
                              AND COALESCE(stats_synced, 0) = 0
                            ORDER BY updated_ts ASC, rowid ASC
                            LIMIT ?
                            """,
                            (max(1, min(500, int(batch_size))),),
                        ).fetchall()
                    if not rows:
                        break

                    records = [_row_to_stats_sync_record(r) for r in rows]
                    task_ids = [rec["task_id"] for rec in records]
                    try:
                        resp = await client.post(
                            sync_url,
                            json={"records": records},
                            headers={"X-Expand-Sync-Token": sync_secret},
                        )
                        if resp.status_code != 200:
                            last_error = f"HTTP {resp.status_code}: {resp.text[:200]}"
                            raise RuntimeError(last_error)
                        body = resp.json()
                        if not isinstance(body, dict) or not isinstance(body.get("accepted_ids"), list):
                            last_error = "invalid_stats_sync_response: missing accepted_ids list"
                            raise RuntimeError(last_error)
                        accepted = {
                            str(item).strip()
                            for item in body["accepted_ids"]
                            if isinstance(item, str) and item.strip()
                        }
                        now_ts = _now_ts()
                        batch_synced = 0
                        with _get_conn() as conn:
                            for tid in task_ids:
                                if tid in accepted:
                                    conn.execute(
                                        """
                                        UPDATE expand_tasks
                                        SET stats_synced = 1,
                                            stats_synced_at = ?,
                                            stats_sync_attempts = COALESCE(stats_sync_attempts, 0) + 1,
                                            stats_sync_error = ''
                                        WHERE task_id = ?
                                        """,
                                        (now_ts, tid),
                                    )
                                    total_synced += 1
                                    batch_synced += 1
                                else:
                                    conn.execute(
                                        """
                                        UPDATE expand_tasks
                                        SET stats_sync_attempts = COALESCE(stats_sync_attempts, 0) + 1,
                                            stats_sync_error = 'not_accepted_by_main'
                                        WHERE task_id = ?
                                        """,
                                        (tid,),
                                    )
                                    total_failed += 1
                            conn.commit()
                        if batch_synced == 0:
                            last_error = "not_accepted_by_main"
                            break
                    except Exception as exc:
                        err_text = str(exc)[:300]
                        last_error = err_text
                        logger.warning("[ps_expand] stats sync batch failed (%d records): %s", len(task_ids), err_text)
                        try:
                            with _get_conn() as conn:
                                for tid in task_ids:
                                    conn.execute(
                                        """
                                        UPDATE expand_tasks
                                        SET stats_sync_attempts = COALESCE(stats_sync_attempts, 0) + 1,
                                            stats_sync_error = ?
                                        WHERE task_id = ?
                                        """,
                                        (err_text, tid),
                                    )
                                conn.commit()
                        except Exception:
                            pass
                        total_failed += len(task_ids)
                        break
        except Exception as exc:
            last_error = str(exc)[:300]
            logger.warning("[ps_expand] stats sync client error: %s", last_error)

    remaining = 0
    try:
        with _get_conn() as conn:
            rem_row = conn.execute(
                """
                SELECT COUNT(*) AS cnt FROM expand_tasks
                WHERE status IN ('succeeded', 'failed', 'timeout', 'cancelled')
                  AND COALESCE(stats_synced, 0) = 0
                """
            ).fetchone()
            remaining = int(rem_row["cnt"]) if rem_row else 0
    except Exception:
        pass

    result: dict[str, Any] = {
        "synced": total_synced,
        "failed": total_failed,
        "remaining": remaining,
    }
    if last_error:
        result["error"] = last_error
    return result


def _schedule_stats_sync() -> None:
    """非阻塞触发一次后台统计同步；无事件循环或未配置同步地址时静默跳过。"""
    global _stats_sync_task
    if not _resolve_stats_sync_url():
        return
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return
    if _stats_sync_task is not None and not _stats_sync_task.done():
        return

    async def _runner() -> None:
        try:
            await sync_pending_expand_stats()
        except Exception as exc:
            logger.warning("[ps_expand] background stats sync error: %s", exc)

    _stats_sync_task = loop.create_task(_runner())


# ─── 鉴权辅助 ────────────────────────────────────────────


def _verify_client_auth(authorization: Optional[str]) -> None:
    expected = settings.ps_expand_client_token
    if not expected:
        logger.warning("[ps_expand] client request rejected: PS_EXPAND_CLIENT_TOKEN not configured")
        raise HTTPException(
            status_code=503,
            detail={
                "error_code": "PS_EXPAND_DISABLED",
                "error_message": "扩图服务暂未启用，请联系管理员处理。",
            },
        )
    token = ""
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    if not token or not secrets.compare_digest(token, expected):
        raise HTTPException(
            status_code=401,
            detail={"error_code": "UNAUTHORIZED", "error_message": "扩图服务鉴权失败，请联系管理员处理。"},
        )


def _verify_worker_secret(token: Optional[str]) -> None:
    expected = settings.ps_expand_worker_secret
    if not expected:
        raise HTTPException(
            status_code=503,
            detail={
                "error_code": "PS_EXPAND_DISABLED",
                "error_message": "未配置 PS_EXPAND_WORKER_SECRET，Worker 接入默认已禁用。",
            },
        )
    if not token or not secrets.compare_digest(token.strip(), expected):
        raise HTTPException(
            status_code=401,
            detail={"error_code": "UNAUTHORIZED", "error_message": "无效的 Worker Secret。"},
        )


def _queue_position_for_task(conn: sqlite3.Connection, task_id: str) -> int:
    row = conn.execute(
        "SELECT rowid, updated_ts, status FROM expand_tasks WHERE task_id = ?",
        (task_id,),
    ).fetchone()
    if not row or row["status"] != "queued":
        return 0
    cnt = conn.execute(
        """
        SELECT COUNT(*) AS cnt FROM expand_tasks
        WHERE status = 'queued'
          AND (updated_ts < ? OR (updated_ts = ? AND rowid <= ?))
        """,
        (row["updated_ts"], row["updated_ts"], row["rowid"]),
    ).fetchone()
    # 如果有任务正在 processing，排队位次为前面 queued 数 + 1（即 1 表示下一个轮到）
    return int(cnt["cnt"]) if cnt else 1


_SERVICE_UNAVAILABLE_CODES = {
    "PS_AUTH_EXPIRED",
    "PS_CREDITS_EXHAUSTED",
    "PS_FIREFLY_UNAVAILABLE",
    "PS_GENERATIVE_ABORTED",
    "PS_EXPAND_DISABLED",
    "PS_CEP_UNAVAILABLE",
    "PS_HOST_SCRIPT_MISSING",
}


def _to_client_error_message(status: str, error_code: Optional[str]) -> Optional[str]:
    """面向设计师客户端的脱敏错误提示：绝不透出订阅机/PS 内部报错详情。"""
    st = str(status or "").strip().lower()
    if st in ("queued", "processing", "succeeded"):
        return None
    if st == "cancelled":
        return "任务已取消。"
    if st == "timeout":
        return "扩图超时，请稍后重试。"
    code = str(error_code or "").strip().upper()
    if code == "PS_CONTENT_VIOLATION":
        return "画面内容触发安全限制，请调整后重试。"
    if code == "INVALID_FILL_MASK":
        return "选区蒙版无效，请重新拉取选区后重试。"
    if code == "PS_UPSCALE_UNSUPPORTED":
        return "当前订阅机 Photoshop 版本暂不支持生成式放大（需 PS 27+），请联系管理员。"
    if code == "INVALID_EXPAND_SPEC":
        return "扩图参数不符合要求，请调整范围后重试。"
    if code == "CLIENT_TASK_ACTIVE":
        return "当前已有扩图任务正在进行中，请稍候。"
    if code == "QUEUE_FULL":
        return "当前排队人数较多，请稍后再试。"
    if code in _SERVICE_UNAVAILABLE_CODES:
        return "扩图服务暂不可用，请联系管理员处理。"
    return "扩图失败，请稍后重试。"


def _row_to_task_response(conn: sqlite3.Connection, row: sqlite3.Row) -> dict[str, Any]:
    outputs = []
    try:
        outputs = json.loads(row["outputs_json"] or "[]")
    except Exception:
        outputs = []
    requested_variants = int(row["requested_variants"] or 3)
    variants_complete = bool(row["variants_complete"]) if row["variants_complete"] is not None else True
    client_variant_warning = "" if variants_complete else f"仅生成 {len(outputs)}/{requested_variants} 个变体。"
    return {
        "task_id": row["task_id"],
        "status": row["status"],
        "stage": row["stage"] or "",
        "queue_position": _queue_position_for_task(conn, row["task_id"]) if row["status"] == "queued" else 0,
        "outputs": outputs,
        "requested_variants": requested_variants,
        "variants_complete": variants_complete,
        "variant_warning": client_variant_warning,
        "duration_ms": row["duration_ms"],
        "error_code": row["error_code"],
        "error_message": _to_client_error_message(row["status"], row["error_code"]),
        "created_at": row["created_at"],
        "finished_at": row["finished_at"],
    }


# ─── HTTP API 路由 ───────────────────────────────────────


@router.get("/worker/status")
async def get_expand_worker_status(authorization: Optional[str] = Header(default=None)):
    _verify_client_auth(authorization)
    return coordinator.get_worker_status()


@router.post("/tasks", status_code=202)
async def create_expand_task(
    image: UploadFile = File(...),
    spec: str = Form(...),
    mask: Optional[UploadFile] = File(default=None),
    authorization: Optional[str] = Header(default=None),
):
    _verify_client_auth(authorization)

    try:
        raw_spec = json.loads(spec)
        if not isinstance(raw_spec, dict):
            raise ValueError("spec must be a JSON object")
    except Exception:
        raise HTTPException(
            status_code=400,
            detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "spec 参数不是合法的 JSON 对象。"},
        )

    raw_bytes = await image.read()
    max_bytes = max(1024 * 1024, int(settings.ps_expand_max_upload_bytes or (20 * 1024 * 1024)))
    if not raw_bytes:
        raise HTTPException(
            status_code=400,
            detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "上传的原图为空。"},
        )
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": f"原图大小超过 {max_bytes // (1024 * 1024)}MB 限制。"},
        )

    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            orig_w, orig_h = img.size
            img_format = (img.format or "PNG").upper()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=400,
            detail={"error_code": "INVALID_EXPAND_SPEC", "error_message": "无法解析上传的图片格式。"},
        )

    normalized_spec = normalize_expand_spec(raw_spec, orig_w, orig_h)

    mask_bytes: Optional[bytes] = None
    mask_filename = ""
    if normalized_spec["mode"] == "generative_fill":
        if mask is None:
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_FILL_MASK", "error_message": "局部生成/移除模式必须上传选区蒙版（mask）。"},
            )
        mask_bytes = await mask.read()
        if not mask_bytes:
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_FILL_MASK", "error_message": "上传的选区蒙版为空。"},
            )
        if len(mask_bytes) > max_bytes:
            raise HTTPException(
                status_code=413,
                detail={"error_code": "INVALID_FILL_MASK", "error_message": f"选区蒙版超过 {max_bytes // (1024 * 1024)}MB 限制。"},
            )
        try:
            with Image.open(BytesIO(mask_bytes)) as m_img:
                mask_w, mask_h = m_img.size
                mask_min, mask_max = m_img.convert("L").getextrema()
        except (UnidentifiedImageError, OSError):
            raise HTTPException(
                status_code=400,
                detail={"error_code": "INVALID_FILL_MASK", "error_message": "无法解析上传的选区蒙版格式。"},
            )
        if mask_w != orig_w or mask_h != orig_h:
            raise HTTPException(
                status_code=400,
                detail={
                    "error_code": "INVALID_FILL_MASK",
                    "error_message": f"选区蒙版尺寸 {mask_w}x{mask_h} 与原图 {orig_w}x{orig_h} 不一致。",
                },
            )
        if mask_max <= 0:
            raise HTTPException(
                status_code=400,
                detail={
                    "error_code": "INVALID_FILL_MASK",
                    "error_message": "选区蒙版为空白（未选中任何区域），请先拉出选区后重试。",
                },
            )
        if mask_min >= 255:
            raise HTTPException(
                status_code=400,
                detail={
                    "error_code": "INVALID_FILL_MASK",
                    "error_message": "全选整张画布无法执行局部填充，请框选需要编辑或移除的局部区域后重试。",
                },
            )
        mask_filename = "mask.png"
        normalized_spec["mask_filename"] = mask_filename

    client_id = str(raw_spec.get("client_id") or "").strip()[:128]
    client_request_id = str(raw_spec.get("client_request_id") or "").strip()[:128]

    task_id = f"exp_{uuid.uuid4().hex[:18]}"
    ext = ".jpg" if img_format == "JPEG" else ".png"
    input_filename = f"input{ext}"

    now_iso = _now_iso()
    now_ts = _now_ts()
    max_queue = max(1, int(settings.ps_expand_max_queue_size or 20))

    with _get_conn() as conn:
        conn.execute("BEGIN IMMEDIATE")

        # 同一设计师最多 1 条在排/在跑任务，防止手抖连点占满队列
        if client_id:
            existing = conn.execute(
                """
                SELECT task_id, status FROM expand_tasks
                WHERE client_id = ? AND status IN ('queued', 'processing')
                LIMIT 1
                """,
                (client_id,),
            ).fetchone()
            if existing:
                conn.rollback()
                return JSONResponse(
                    status_code=409,
                    content={
                        "error_code": "CLIENT_TASK_ACTIVE",
                        "error_message": "你当前已有任务正在排队或执行中，请等待完成或先取消排队。",
                        "active_task_id": existing["task_id"],
                    },
                )

        q_row = conn.execute("SELECT COUNT(*) AS cnt FROM expand_tasks WHERE status = 'queued'").fetchone()
        if q_row and int(q_row["cnt"]) >= max_queue:
            conn.rollback()
            return JSONResponse(
                status_code=429,
                content={
                    "error_code": "QUEUE_FULL",
                    "error_message": f"当前排队任务已达上限（{max_queue}），请稍后再试。",
                },
            )

        tdir = _task_dir(task_id)
        (tdir / input_filename).write_bytes(raw_bytes)
        if mask_bytes and mask_filename:
            (tdir / mask_filename).write_bytes(mask_bytes)

        requested_variants = 3 if normalized_spec.get("return_all_variants", True) else 1
        conn.execute(
            """
            INSERT INTO expand_tasks (
                task_id, status, stage, client_id, client_request_id,
                input_filename, spec_json, requested_variants, created_at, updated_ts
            ) VALUES (?, 'queued', '', ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                task_id,
                client_id,
                client_request_id,
                input_filename,
                json.dumps(normalized_spec, ensure_ascii=False),
                requested_variants,
                now_iso,
                now_ts,
            ),
        )
        queue_pos = _queue_position_for_task(conn, task_id)
        conn.commit()

    # 若当前有空闲 Worker，立刻派单
    dispatched = await coordinator.dispatch_next()
    return {
        "task_id": task_id,
        "status": "processing" if dispatched else "queued",
        "queue_position": 0 if dispatched else queue_pos,
        "created_at": now_iso,
    }


@router.get("/tasks/{task_id}")
async def get_expand_task(task_id: str, authorization: Optional[str] = Header(default=None)):
    _verify_client_auth(authorization)
    if not _SAFE_SEGMENT_RE.match(task_id):
        raise HTTPException(status_code=400, detail="Invalid task_id")
    with _get_conn() as conn:
        row = conn.execute("SELECT * FROM expand_tasks WHERE task_id = ?", (task_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Task not found")
        return _row_to_task_response(conn, row)


@router.post("/tasks/{task_id}/cancel")
async def cancel_expand_task(task_id: str, authorization: Optional[str] = Header(default=None)):
    _verify_client_auth(authorization)
    if not _SAFE_SEGMENT_RE.match(task_id):
        raise HTTPException(status_code=400, detail="Invalid task_id")
    with _get_conn() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT status FROM expand_tasks WHERE task_id = ?", (task_id,)).fetchone()
        if not row:
            conn.rollback()
            raise HTTPException(status_code=404, detail="Task not found")
        if row["status"] != "queued":
            conn.rollback()
            return JSONResponse(
                status_code=409,
                content={
                    "error_code": "CANNOT_CANCEL",
                    "error_message": f"任务当前状态为 {row['status']}，仅排队中的任务可取消。",
                },
            )
        conn.execute(
            """
            UPDATE expand_tasks
            SET status = 'cancelled', stage = '', finished_at = ?, updated_ts = ?
            WHERE task_id = ? AND status = 'queued'
            """,
            (_now_iso(), _now_ts(), task_id),
        )
        conn.commit()
    _schedule_stats_sync()
    return {"task_id": task_id, "status": "cancelled"}


@router.get("/files/{task_id}/{filename}")
async def get_expand_output_file(
    task_id: str,
    filename: str,
    authorization: Optional[str] = Header(default=None),
):
    _verify_client_auth(authorization)
    if not _SAFE_SEGMENT_RE.match(task_id) or not _SAFE_SEGMENT_RE.match(filename):
        raise HTTPException(status_code=400, detail="Invalid file path")
    if filename.startswith("input.") or filename.startswith("mask."):
        raise HTTPException(status_code=403, detail="Input files are internal only")
    target = (_expand_storage_root() / task_id / filename).resolve()
    if not target.is_file() or _expand_storage_root().resolve() not in target.parents:
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(path=str(target))


# ─── Worker 内部文件接口、统计同步接口与反向 WebSocket ─────


@router.post("/internal/stats-sync")
async def receive_expand_stats_sync(
    payload: dict[str, Any] = Body(...),
    x_expand_sync_token: Optional[str] = Header(default=None, alias="X-Expand-Sync-Token"),
    x_worker_token: Optional[str] = Header(default=None, alias="X-Worker-Token"),
):
    """主服务（8000）接收来自 8035 扩图服务的统计批次，幂等落库（按 task_id 去重）。"""
    _verify_stats_sync_secret(x_expand_sync_token or x_worker_token)
    raw_records = payload.get("records") if isinstance(payload, dict) else None
    if not isinstance(raw_records, list):
        raise HTTPException(
            status_code=400,
            detail={"error_code": "INVALID_PAYLOAD", "error_message": "records 必须为数组。"},
        )
    if len(raw_records) > 500:
        raise HTTPException(
            status_code=400,
            detail={"error_code": "INVALID_PAYLOAD", "error_message": "单批同步记录数不能超过 500 条。"},
        )
    result = job_store.upsert_ps_expand_stats_records(raw_records)
    return {"ok": True, **result}


@router.post("/internal/stats-backfill")
async def trigger_expand_stats_backfill(
    force: bool = Query(default=False),
    x_expand_sync_token: Optional[str] = Header(default=None, alias="X-Expand-Sync-Token"),
    x_worker_token: Optional[str] = Header(default=None, alias="X-Worker-Token"),
):
    """8035 侧手动触发历史记录回填（force=true 可重推全部历史终态任务，主服务按 task_id 幂等去重）。"""
    _verify_stats_sync_secret(x_expand_sync_token or x_worker_token)
    result = await sync_pending_expand_stats(batch_size=200, max_batches=50, force_backfill=force)
    return {"ok": True, **result}


@router.get("/internal/input/{task_id}/{filename}")
async def get_expand_input_file_for_worker(
    task_id: str,
    filename: str,
    x_worker_token: Optional[str] = Header(default=None, alias="X-Worker-Token"),
    token: Optional[str] = Query(default=None),
):
    _verify_worker_secret(x_worker_token or token)
    if not _SAFE_SEGMENT_RE.match(task_id) or not _SAFE_SEGMENT_RE.match(filename):
        raise HTTPException(status_code=400, detail="Invalid path")
    target = (_expand_storage_root() / task_id / filename).resolve()
    if not target.is_file() or _expand_storage_root().resolve() not in target.parents:
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(path=str(target))


@router.post("/internal/upload")
async def upload_expand_variant_from_worker(
    task_id: str = Form(...),
    variant_index: int = Form(0),
    artifact_type: str = Form("preview"),
    file: UploadFile = File(...),
    x_worker_token: Optional[str] = Header(default=None, alias="X-Worker-Token"),
    token: Optional[str] = Query(default=None),
):
    _verify_worker_secret(x_worker_token or token)
    if not _SAFE_SEGMENT_RE.match(task_id):
        raise HTTPException(status_code=400, detail="Invalid task_id")

    kind = str(artifact_type or "preview").strip().lower()
    if kind not in ("preview", "psd"):
        raise HTTPException(status_code=400, detail="Invalid artifact_type")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty upload")

    tdir = _task_dir(task_id)

    if kind == "psd":
        # 校验 Adobe Photoshop PSD/PSB 文件头（8BPS + version 1 或 2）
        if len(raw_bytes) < 26 or raw_bytes[:4] != b"8BPS":
            raise HTTPException(status_code=400, detail="Invalid PSD upload (missing 8BPS header)")
        if len(raw_bytes) > 200 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="PSD upload exceeds 200MB limit")
        filename = f"v{int(variant_index)}.psd"
        out_path = tdir / filename
        out_path.write_bytes(raw_bytes)
        return {
            "variant_index": int(variant_index),
            "artifact_type": "psd",
            "url": f"/api/v1/expand/files/{task_id}/{filename}",
            "size_bytes": len(raw_bytes),
        }

    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            w, h = img.size
            fmt = (img.format or "JPEG").upper()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="Invalid image upload")

    ext = ".png" if fmt == "PNG" else ".jpg"
    filename = f"v{int(variant_index)}{ext}"
    out_path = tdir / filename
    out_path.write_bytes(raw_bytes)

    return {
        "variant_index": int(variant_index),
        "artifact_type": "preview",
        "url": f"/api/v1/expand/files/{task_id}/{filename}",
        "width": w,
        "height": h,
        "size_bytes": len(raw_bytes),
    }


@router.websocket("/worker")
async def expand_worker_websocket(
    websocket: WebSocket,
    worker_id: str = Query(default="win-ps-01"),
    token: str = Query(default=""),
):
    expected = settings.ps_expand_worker_secret
    if not expected:
        await websocket.close(code=4403, reason="PS_EXPAND_WORKER_SECRET not configured")
        return
    if not token or not secrets.compare_digest(token.strip(), expected):
        await websocket.close(code=4401, reason="Unauthorized")
        return

    safe_worker_id = re.sub(r"[^A-Za-z0-9._-]", "_", worker_id.strip())[:64] or "win-ps-01"
    await websocket.accept()
    worker = await coordinator.register_worker(safe_worker_id, websocket)
    logger.info("[ps_expand] worker connected: %s", safe_worker_id)

    try:
        while True:
            text = await websocket.receive_text()
            try:
                payload = json.loads(text)
            except Exception:
                continue
            if isinstance(payload, dict):
                await coordinator.handle_worker_message(worker, payload)
    except WebSocketDisconnect:
        logger.info("[ps_expand] worker disconnected: %s", safe_worker_id)
    except Exception as exc:
        logger.warning("[ps_expand] worker ws error (%s): %s", safe_worker_id, exc)
    finally:
        await coordinator.unregister_worker(safe_worker_id, websocket)
