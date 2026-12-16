from __future__ import annotations

import asyncio
import gc
import io
import json
import tempfile
import time
import unittest
import warnings
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image
from starlette.websockets import WebSocketDisconnect

from backend import ps_expand
from backend.config import settings


def _make_png_bytes(width: int = 200, height: int = 100, color: tuple[int, int, int] = (40, 120, 220)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), color).save(buf, format="PNG")
    return buf.getvalue()


class TestPsExpand(unittest.TestCase):
    CLIENT_HEADERS = {"Authorization": "Bearer test-client-token"}
    WORKER_HEADERS = {"X-Worker-Token": "test-worker-secret"}

    def setUp(self) -> None:
        self._tmpdir = tempfile.TemporaryDirectory()
        tmp_path = Path(self._tmpdir.name)
        self._orig_db = ps_expand.DB_PATH
        self._orig_out = settings.output_path
        self._orig_secret = settings.ps_expand_worker_secret
        self._orig_client_token = settings.ps_expand_client_token
        self._orig_max_side = settings.ps_expand_max_side
        self._orig_max_queue = settings.ps_expand_max_queue_size

        ps_expand.DB_PATH = tmp_path / "test_expand.db"
        settings.output_path = tmp_path / "output"
        settings.output_path.mkdir(parents=True, exist_ok=True)
        settings.ps_expand_worker_secret = "test-worker-secret"
        settings.ps_expand_client_token = "test-client-token"
        settings.ps_expand_max_side = 6000
        settings.ps_expand_max_queue_size = 3

        ps_expand.coordinator._workers.clear()
        ps_expand.init_ps_expand_tables()

        app = FastAPI()
        app.include_router(ps_expand.router)
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.client.close()
        ps_expand.coordinator._workers.clear()
        ps_expand.DB_PATH = self._orig_db
        settings.output_path = self._orig_out
        settings.ps_expand_worker_secret = self._orig_secret
        settings.ps_expand_client_token = self._orig_client_token
        settings.ps_expand_max_side = self._orig_max_side
        settings.ps_expand_max_queue_size = self._orig_max_queue
        gc.collect()
        self._tmpdir.cleanup()

    def test_fail_closed_auth_when_secrets_unset_or_invalid(self) -> None:
        img = _make_png_bytes(200, 100)

        # 未配置客户端 token 时默认禁用（503）
        settings.ps_expand_client_token = ""
        self.assertEqual(self.client.get("/api/v1/expand/worker/status").status_code, 503)
        self.assertEqual(
            self.client.post(
                "/api/v1/expand/tasks",
                files={"image": ("demo.png", img, "image/png")},
                data={"spec": json.dumps({"mode": "padding", "padding": {"top": 50, "right": 0, "bottom": 0, "left": 0}})},
            ).status_code,
            503,
        )

        # 未配置 Worker secret 时拒绝 WS 连接与内部上传
        settings.ps_expand_worker_secret = ""
        with self.assertRaises(WebSocketDisconnect) as ctx:
            with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=anything"):
                pass
        self.assertEqual(ctx.exception.code, 4403)

        r_up = self.client.post(
            "/api/v1/expand/internal/upload",
            data={"task_id": "exp_demo", "variant_index": "0"},
            files={"file": ("v0.png", img, "image/png")},
        )
        self.assertEqual(r_up.status_code, 503)

        # 配置客户端 token 后，缺失或错误 token 返回 401
        settings.ps_expand_client_token = "strong-secret-token"
        self.assertEqual(self.client.get("/api/v1/expand/worker/status").status_code, 401)
        self.assertEqual(
            self.client.get("/api/v1/expand/worker/status", headers={"Authorization": "Bearer wrong"}).status_code,
            401,
        )
        self.assertEqual(
            self.client.get("/api/v1/expand/worker/status", headers={"Authorization": "Bearer strong-secret-token"}).status_code,
            200,
        )

    def test_normalize_expand_spec_modes(self) -> None:
        spec_pad = ps_expand.normalize_expand_spec(
            {"mode": "padding", "padding": {"top": 50, "right": 100, "bottom": 0, "left": 20}},
            200,
            100,
        )
        self.assertEqual(spec_pad["target_width"], 320)
        self.assertEqual(spec_pad["target_height"], 150)
        self.assertEqual(spec_pad["padding"], {"top": 50, "right": 100, "bottom": 0, "left": 20})

        spec_ts = ps_expand.normalize_expand_spec(
            {"mode": "target_size", "target_size": {"width": 400, "height": 200, "anchor": "top_left"}},
            200,
            100,
        )
        self.assertEqual(spec_ts["padding"], {"top": 0, "right": 200, "bottom": 100, "left": 0})

        spec_ar = ps_expand.normalize_expand_spec(
            {"mode": "aspect_ratio", "aspect_ratio": "1:1", "anchor": "center"},
            200,
            100,
        )
        self.assertEqual(spec_ar["target_width"], 200)
        self.assertEqual(spec_ar["target_height"], 200)
        self.assertEqual(spec_ar["padding"], {"top": 50, "right": 0, "bottom": 50, "left": 0})

    def test_submit_validation_queue_and_cancel_no_resource_warning(self) -> None:
        img = _make_png_bytes(200, 100)

        with warnings.catch_warnings(record=True) as caught:
            warnings.simplefilter("always", ResourceWarning)

            r_bad = self.client.post(
                "/api/v1/expand/tasks",
                headers=self.CLIENT_HEADERS,
                files={"image": ("demo.png", img, "image/png")},
                data={"spec": json.dumps({"mode": "padding", "padding": {"top": 6000, "right": 0, "bottom": 0, "left": 0}})},
            )
            self.assertEqual(r_bad.status_code, 400)

            r1 = self.client.post(
                "/api/v1/expand/tasks",
                headers=self.CLIENT_HEADERS,
                files={"image": ("demo.png", img, "image/png")},
                data={"spec": json.dumps({"mode": "padding", "padding": {"top": 100, "right": 0, "bottom": 0, "left": 0}, "client_id": "mac-a:alice"})},
            )
            self.assertEqual(r1.status_code, 202)
            t1 = r1.json()
            self.assertEqual(t1["status"], "queued")
            self.assertEqual(t1["queue_position"], 1)

            r_dup = self.client.post(
                "/api/v1/expand/tasks",
                headers=self.CLIENT_HEADERS,
                files={"image": ("demo.png", img, "image/png")},
                data={"spec": json.dumps({"mode": "padding", "padding": {"top": 100, "right": 0, "bottom": 0, "left": 0}, "client_id": "mac-a:alice"})},
            )
            self.assertEqual(r_dup.status_code, 409)
            self.assertEqual(r_dup.json()["error_code"], "CLIENT_TASK_ACTIVE")

            r2 = self.client.post(
                "/api/v1/expand/tasks",
                headers=self.CLIENT_HEADERS,
                files={"image": ("demo.png", img, "image/png")},
                data={"spec": json.dumps({"mode": "padding", "padding": {"top": 0, "right": 80, "bottom": 0, "left": 0}, "client_id": "win-b:bob"})},
            )
            self.assertEqual(r2.status_code, 202)
            t2 = r2.json()
            self.assertEqual(t2["queue_position"], 2)

            rc = self.client.post(f"/api/v1/expand/tasks/{t1['task_id']}/cancel", headers=self.CLIENT_HEADERS)
            self.assertEqual(rc.status_code, 200)
            self.assertEqual(rc.json()["status"], "cancelled")

            rt2 = self.client.get(f"/api/v1/expand/tasks/{t2['task_id']}", headers=self.CLIENT_HEADERS)
            self.assertEqual(rt2.status_code, 200)
            self.assertEqual(rt2.json()["queue_position"], 1)

            gc.collect()
            resource_warnings = [w for w in caught if issubclass(w.category, ResourceWarning)]
            self.assertEqual(resource_warnings, [])

    def test_timeout_quarantines_worker_until_recovery(self) -> None:
        """回归测试：第一单 PS_EXEC_TIMEOUT 后必须隔离 Worker，绝不立即派发第二单；直到恢复/重启重连后再派发。"""
        img = _make_png_bytes(200, 100)

        r1 = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("a.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "padding", "padding": {"top": 50, "right": 0, "bottom": 0, "left": 0}, "client_id": "u1"})},
        )
        r2 = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("b.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "padding", "padding": {"top": 0, "right": 50, "bottom": 0, "left": 0}, "client_id": "u2"})},
        )
        task1_id = r1.json()["task_id"]
        task2_id = r2.json()["task_id"]

        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws:
            ws.send_json({"type": "worker.hello", "ps_version": "26.0.0", "worker_version": "1.0.0"})
            assigned1 = ws.receive_json()
            self.assertEqual(assigned1["task_id"], task1_id)

            # Worker 触发软超时并上报 PS_EXEC_TIMEOUT
            ws.send_json({
                "type": "task.error",
                "task_id": task1_id,
                "error_code": "PS_EXEC_TIMEOUT",
                "error_message": "soft timeout",
                "quarantined": True,
            })
            ack = ws.receive_json()
            self.assertEqual(ack["type"], "task.ack")
            self.assertEqual(ack["task_id"], task1_id)
            # 发 ping 确认同步点：此时仍处于隔离态，第二单不能被派发
            ws.send_json({"type": "ping", "busy": True, "paused": False, "quarantined": True})
            pong = ws.receive_json()
            self.assertEqual(pong["type"], "pong")

            st = self.client.get("/api/v1/expand/worker/status", headers=self.CLIENT_HEADERS).json()
            self.assertTrue(st["quarantined"])
            self.assertTrue(st["busy"])

            t1_state = self.client.get(f"/api/v1/expand/tasks/{task1_id}", headers=self.CLIENT_HEADERS).json()
            t2_state = self.client.get(f"/api/v1/expand/tasks/{task2_id}", headers=self.CLIENT_HEADERS).json()
            self.assertEqual(t1_state["status"], "timeout")
            self.assertEqual(t2_state["status"], "queued")

        # 模拟 Watchdog 强杀重启 PS 后 Worker 全新重连，第二单才被派发
        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws2:
            ws2.send_json({"type": "worker.hello", "ps_version": "26.0.0", "worker_version": "1.0.0"})
            assigned2 = ws2.receive_json()
            self.assertEqual(assigned2["type"], "task.assign")
            self.assertEqual(assigned2["task_id"], task2_id)

    def test_reconnect_preserves_quarantine_and_busy_state(self) -> None:
        """二审 P1 回归：同 PS 断线重连携带 busy/quarantined 时严禁派发第二单；task.rejected 可安全放回队列。"""
        img = _make_png_bytes(200, 100)
        r1 = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("a.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "padding", "padding": {"top": 50, "right": 0, "bottom": 0, "left": 0}, "client_id": "u1"})},
        )
        r2 = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("b.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "padding", "padding": {"top": 0, "right": 50, "bottom": 0, "left": 0}, "client_id": "u2"})},
        )
        task1_id = r1.json()["task_id"]
        task2_id = r2.json()["task_id"]

        # 第一单软超时后连接断开
        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws1:
            ws1.send_json({"type": "worker.hello", "ps_version": "26.0.0", "worker_version": "1.0.0", "busy": False, "quarantined": False})
            assigned1 = ws1.receive_json()
            self.assertEqual(assigned1["task_id"], task1_id)
            ws1.send_json({
                "type": "task.error",
                "task_id": task1_id,
                "error_code": "PS_EXEC_TIMEOUT",
                "error_message": "soft timeout",
                "quarantined": True,
            })

        # 同一个 PS（尚未重启恢复）用相同 worker_id 重连，hello 携带 busy=True, quarantined=True
        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws_reconn:
            ws_reconn.send_json({
                "type": "worker.hello",
                "ps_version": "26.0.0",
                "worker_version": "1.0.0",
                "busy": True,
                "quarantined": True,
                "current_task_id": task1_id,
            })
            ws_reconn.send_json({"type": "ping", "busy": True, "paused": False, "quarantined": True})
            pong = ws_reconn.receive_json()
            self.assertEqual(pong["type"], "pong")

            # 第二单必须仍然处于 queued，绝不能被错误派发
            t2_state = self.client.get(f"/api/v1/expand/tasks/{task2_id}", headers=self.CLIENT_HEADERS).json()
            self.assertEqual(t2_state["status"], "queued")
            st = self.client.get("/api/v1/expand/worker/status", headers=self.CLIENT_HEADERS).json()
            self.assertTrue(st["quarantined"])
            self.assertTrue(st["busy"])

            # 只有当 Worker 明确上报原生已结束（busy=False, quarantined=False）才派发第二单
            ws_reconn.send_json({"type": "ping", "busy": False, "paused": False, "quarantined": False})
            msg_a = ws_reconn.receive_json()
            msg_b = ws_reconn.receive_json()
            types = {msg_a["type"]: msg_a, msg_b["type"]: msg_b}
            self.assertIn("task.assign", types)
            self.assertEqual(types["task.assign"]["task_id"], task2_id)

            # 测试 task.rejected 兜底：若 Worker 拒收，任务放回 queued
            ws_reconn.send_json({
                "type": "task.rejected",
                "task_id": task2_id,
                "reason": "busy",
                "busy": True,
                "paused": False,
                "quarantined": False,
                "current_task_id": task1_id,
            })
            ws_reconn.send_json({"type": "ping", "busy": True, "paused": False, "quarantined": False})
            self.assertEqual(ws_reconn.receive_json()["type"], "pong")
            t2_after_reject = self.client.get(f"/api/v1/expand/tasks/{task2_id}", headers=self.CLIENT_HEADERS).json()
            self.assertEqual(t2_after_reject["status"], "queued")

    def test_partial_variants_reported_explicitly(self) -> None:
        """二审 P2 回归：请求 3 变体但 PS 仅返回 1 张时，必须明确标记 variants_complete=False 与 warning。"""
        img = _make_png_bytes(200, 100)
        r_sub = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("demo.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "padding", "padding": {"top": 32, "right": 32, "bottom": 0, "left": 0}, "return_all_variants": True})},
        )
        task_id = r_sub.json()["task_id"]

        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws:
            ws.send_json({"type": "worker.hello", "ps_version": "26.0.0", "worker_version": "1.0.0"})
            assigned = ws.receive_json()
            ru = self.client.post(
                assigned["upload_url"],
                headers=self.WORKER_HEADERS,
                data={"task_id": task_id, "variant_index": "0"},
                files={"file": ("v0.png", _make_png_bytes(232, 132), "image/png")},
            )
            ws.send_json({
                "type": "task.result",
                "task_id": task_id,
                "outputs": [ru.json()],
                "requested_variants": 3,
                "variants_complete": False,
                "variant_warning": "PS 26.0.0 变体切换不可用，仅导出 1/3 个变体",
                "duration_ms": 8200,
            })
            ack = ws.receive_json()
            self.assertEqual(ack["type"], "task.ack")
            self.assertEqual(ack["task_id"], task_id)
            ws.send_json({"type": "ping", "busy": False, "paused": False, "quarantined": False})
            self.assertEqual(ws.receive_json()["type"], "pong")

        res = self.client.get(f"/api/v1/expand/tasks/{task_id}", headers=self.CLIENT_HEADERS).json()
        self.assertEqual(res["status"], "succeeded")
        self.assertEqual(len(res["outputs"]), 1)
        self.assertEqual(res["requested_variants"], 3)
        self.assertFalse(res["variants_complete"])
        self.assertIn("1/3", res["variant_warning"])

    def test_transient_disconnect_recovers_and_delivers_result(self) -> None:
        """三审 P1 回归：执行中短暂断线不立即判 timeout，同 Worker 重连后可正常交付 task.result 并收到 task.ack。"""
        img = _make_png_bytes(200, 100)
        r_sub = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("demo.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "padding", "padding": {"top": 40, "right": 0, "bottom": 0, "left": 0}, "return_all_variants": False})},
        )
        task_id = r_sub.json()["task_id"]

        # 接单后模拟短暂网络断线
        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws1:
            ws1.send_json({"type": "worker.hello", "ps_version": "26.0.0", "worker_version": "1.0.0"})
            assigned = ws1.receive_json()
            self.assertEqual(assigned["task_id"], task_id)

        # 断线后仍在宽限期内，任务必须保持 processing 而非立刻 timeout
        mid = self.client.get(f"/api/v1/expand/tasks/{task_id}", headers=self.CLIENT_HEADERS).json()
        self.assertEqual(mid["status"], "processing")

        # 同一个 Worker 重连上报原任务 busy，上传成图并交付 task.result
        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws2:
            ws2.send_json({
                "type": "worker.hello",
                "ps_version": "26.0.0",
                "worker_version": "1.0.0",
                "busy": True,
                "quarantined": False,
                "current_task_id": task_id,
            })
            ru = self.client.post(
                assigned["upload_url"],
                headers=self.WORKER_HEADERS,
                data={"task_id": task_id, "variant_index": "0"},
                files={"file": ("v0.png", _make_png_bytes(200, 140), "image/png")},
            )
            self.assertEqual(ru.status_code, 200)
            ws2.send_json({
                "type": "task.result",
                "task_id": task_id,
                "outputs": [ru.json()],
                "requested_variants": 1,
                "variants_complete": True,
                "duration_ms": 9500,
            })
            ack = ws2.receive_json()
            self.assertEqual(ack["type"], "task.ack")
            self.assertTrue(ack["accepted"])
            self.assertEqual(ack["task_id"], task_id)
            self.assertEqual(ack["status"], "succeeded")

            # 幂等重复交付应返回 accepted=True, idempotent=True
            ws2.send_json({
                "type": "task.result",
                "task_id": task_id,
                "outputs": [ru.json()],
                "requested_variants": 1,
                "variants_complete": True,
                "duration_ms": 9500,
            })
            ack_dup = ws2.receive_json()
            self.assertEqual(ack_dup["type"], "task.ack")
            self.assertTrue(ack_dup["accepted"])
            self.assertTrue(ack_dup.get("idempotent"))
            self.assertEqual(ack_dup["status"], "succeeded")

        done = self.client.get(f"/api/v1/expand/tasks/{task_id}", headers=self.CLIENT_HEADERS).json()
        self.assertEqual(done["status"], "succeeded")
        self.assertEqual(len(done["outputs"]), 1)

    def test_late_result_after_sweep_timeout_returns_rejected_ack(self) -> None:
        """四审 P2 回归：sweeper 已判超时后迟到交付 task.result，ack 必须返回 accepted=False 与真实终态 timeout。"""
        img = _make_png_bytes(200, 100)
        r_sub = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("demo.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "padding", "padding": {"top": 40, "right": 0, "bottom": 0, "left": 0}, "return_all_variants": False})},
        )
        task_id = r_sub.json()["task_id"]

        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws1:
            ws1.send_json({"type": "worker.hello", "ps_version": "26.0.0", "worker_version": "1.0.0"})
            assigned = ws1.receive_json()
            self.assertEqual(assigned["task_id"], task_id)

        # 模拟断线超过宽限期并执行 sweep_once
        ps_expand.coordinator._disconnected_at["win-ps-01"] = time.time() - (ps_expand._DISCONNECT_GRACE_SEC + 10)
        asyncio.run(ps_expand.coordinator.sweep_once())

        timed_out = self.client.get(f"/api/v1/expand/tasks/{task_id}", headers=self.CLIENT_HEADERS).json()
        self.assertEqual(timed_out["status"], "timeout")

        # 同 Worker 重连补交结果，服务端必须如实返回 accepted=False, status='timeout'
        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws2:
            ws2.send_json({
                "type": "worker.hello",
                "ps_version": "26.0.0",
                "worker_version": "1.0.0",
                "busy": True,
                "quarantined": False,
                "current_task_id": task_id,
            })
            ws2.send_json({
                "type": "task.result",
                "task_id": task_id,
                "outputs": [{"variant_index": 0, "url": f"/api/v1/expand/files/{task_id}/v0.png"}],
                "requested_variants": 1,
                "variants_complete": True,
                "duration_ms": 60000,
            })
            ack = ws2.receive_json()
            self.assertEqual(ack["type"], "task.ack")
            self.assertFalse(ack["accepted"])
            self.assertEqual(ack["status"], "timeout")
            self.assertEqual(ack["reason"], "task_not_processing_or_owner_mismatch")

        after = self.client.get(f"/api/v1/expand/tasks/{task_id}", headers=self.CLIENT_HEADERS).json()
        self.assertEqual(after["status"], "timeout")
        self.assertEqual(after["outputs"], [])

    def test_psd_artifact_upload_validation_and_download(self) -> None:
        """验证原生分层 PSD 工件上传（8BPS 文件头校验）与鉴权下载。"""
        fake_psd = b"8BPS\x00\x01" + b"\x00" * 32
        task_id = "exp_psd_test_001"

        # 非法文件头应返回 400
        r_bad = self.client.post(
            "/api/v1/expand/internal/upload",
            headers=self.WORKER_HEADERS,
            data={"task_id": task_id, "variant_index": "0", "artifact_type": "psd"},
            files={"file": ("v0.psd", b"NOT_A_PSD_HEADER_1234567890", "application/octet-stream")},
        )
        self.assertEqual(r_bad.status_code, 400)

        # 合法 8BPS PSD 上传成功
        r_ok = self.client.post(
            "/api/v1/expand/internal/upload",
            headers=self.WORKER_HEADERS,
            data={"task_id": task_id, "variant_index": "0", "artifact_type": "psd"},
            files={"file": ("v0.psd", fake_psd, "application/octet-stream")},
        )
        self.assertEqual(r_ok.status_code, 200)
        body = r_ok.json()
        self.assertEqual(body["artifact_type"], "psd")
        self.assertTrue(body["url"].endswith("/v0.psd"))

        # 未鉴权下载拒绝，携带客户端令牌下载成功
        self.assertEqual(self.client.get(body["url"]).status_code, 401)
        r_dl = self.client.get(body["url"], headers=self.CLIENT_HEADERS)
        self.assertEqual(r_dl.status_code, 200)
        self.assertEqual(r_dl.content, fake_psd)

    def test_xlj_studio_operation_logs_and_admin_stats(self) -> None:
        """验证 PS 扩图完成记录同步写入 operation_logs，并被 load_admin_stats() 汇总。"""
        from backend import job_store

        orig_store_db = job_store._DB_PATH
        job_store._DB_PATH = ps_expand.DB_PATH
        try:
            job_store.init_db()
            ps_expand.init_ps_expand_tables()

            img = _make_png_bytes(200, 100)
            r_sub = self.client.post(
                "/api/v1/expand/tasks",
                headers=self.CLIENT_HEADERS,
                files={"image": ("demo.png", img, "image/png")},
                data={"spec": json.dumps({"mode": "padding", "padding": {"top": 40, "right": 0, "bottom": 0, "left": 0}, "client_id": "design-mac:xuduo"})},
            )
            task_id = r_sub.json()["task_id"]

            with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws:
                ws.send_json({"type": "worker.hello", "ps_version": "26.0.0", "worker_version": "1.0.0"})
                assigned = ws.receive_json()
                ru = self.client.post(
                    assigned["upload_url"],
                    headers=self.WORKER_HEADERS,
                    data={"task_id": task_id, "variant_index": "0"},
                    files={"file": ("v0.png", _make_png_bytes(200, 140), "image/png")},
                )
                ws.send_json({
                    "type": "task.result",
                    "task_id": task_id,
                    "outputs": [ru.json()],
                    "requested_variants": 1,
                    "variants_complete": True,
                    "duration_ms": 11000,
                })
                ack = ws.receive_json()
                self.assertTrue(ack["accepted"])

            stats = job_store.load_admin_stats()
            self.assertIn("ps_expand", stats)
            self.assertEqual(stats["ps_expand"]["total"], 1)
            self.assertEqual(stats["ps_expand"]["succeeded"], 1)
            self.assertEqual(stats["ps_expand"]["avg_duration_ms"], 11000)
            self.assertEqual(stats["ps_expand"]["by_client"][0]["client_id"], "design-mac:xuduo")
            self.assertGreaterEqual(stats["operations_logged"], 1)
        finally:
            job_store._DB_PATH = orig_store_db

    def test_server_side_timeout_paths_write_operation_log_once(self) -> None:
        """五审 P2 回归：服务端判定的超时（_mark_task_timeout / worker 重启回收 / 启动回收）均幂等写入 operation_logs。"""
        from backend import job_store

        orig_store_db = job_store._DB_PATH
        job_store._DB_PATH = ps_expand.DB_PATH
        try:
            job_store.init_db()
            ps_expand.init_ps_expand_tables()
            img = _make_png_bytes(200, 100)

            def _submit_and_claim(client_id: str) -> str:
                r = self.client.post(
                    "/api/v1/expand/tasks",
                    headers=self.CLIENT_HEADERS,
                    files={"image": ("demo.png", img, "image/png")},
                    data={"spec": json.dumps({"mode": "padding", "padding": {"top": 40, "right": 0, "bottom": 0, "left": 0}, "client_id": client_id})},
                )
                tid = r.json()["task_id"]
                row = ps_expand.coordinator._claim_next_queued_task("win-ps-01")
                self.assertIsNotNone(row)
                self.assertEqual(row["task_id"], tid)
                return tid

            # 1. _mark_task_timeout 首次写日志，重复调用不重复记账
            t1 = _submit_and_claim("c1")
            ps_expand.coordinator._mark_task_timeout(t1, "timeout 1")
            ps_expand.coordinator._mark_task_timeout(t1, "timeout 1 dup")

            # 2. _mark_worker_stale_processing_timeout
            t2 = _submit_and_claim("c2")
            ps_expand.coordinator._mark_worker_stale_processing_timeout("win-ps-01", "worker restarted")

            # 3. init_ps_expand_tables 启动回收
            t3 = _submit_and_claim("c3")
            ps_expand.init_ps_expand_tables()

            with ps_expand._get_conn() as conn:
                rows = conn.execute(
                    "SELECT detail FROM operation_logs WHERE action = 'ps_expand' ORDER BY rowid ASC"
                ).fetchall()
            self.assertEqual(len(rows), 3)
            details = [r["detail"] for r in rows]
            self.assertTrue(any(t1 in d and "status=timeout" in d for d in details))
            self.assertTrue(any(t2 in d and "status=timeout" in d for d in details))
            self.assertTrue(any(t3 in d and "status=timeout" in d for d in details))
        finally:
            job_store._DB_PATH = orig_store_db

    def test_end_to_end_worker_ws_flow(self) -> None:
        img = _make_png_bytes(200, 100)

        r_sub = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("demo.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "padding", "padding": {"top": 50, "right": 50, "bottom": 0, "left": 0}, "client_id": "mac-a:alice"})},
        )
        self.assertEqual(r_sub.status_code, 202)
        task_id = r_sub.json()["task_id"]

        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws:
            ws.send_json({"type": "worker.hello", "ps_version": "26.1.0", "worker_version": "1.0.0"})
            assigned = ws.receive_json()
            self.assertEqual(assigned["type"], "task.assign")
            self.assertEqual(assigned["task_id"], task_id)

            st = self.client.get("/api/v1/expand/worker/status", headers=self.CLIENT_HEADERS).json()
            self.assertTrue(st["online"])
            self.assertTrue(st["busy"])
            self.assertFalse(st["quarantined"])
            self.assertEqual(st["current_task_id"], task_id)

            rc = self.client.post(f"/api/v1/expand/tasks/{task_id}/cancel", headers=self.CLIENT_HEADERS)
            self.assertEqual(rc.status_code, 409)

            r_in = self.client.get(assigned["image_url"], headers=self.WORKER_HEADERS)
            self.assertEqual(r_in.status_code, 200)
            self.assertEqual(len(r_in.content), len(img))

            ws.send_json({"type": "task.progress", "task_id": task_id, "stage": "expanding"})
            outputs = []
            for idx, color in enumerate([(200, 60, 60), (60, 200, 60), (60, 60, 200)]):
                out_bytes = _make_png_bytes(250, 150, color)
                ru = self.client.post(
                    assigned["upload_url"],
                    headers=self.WORKER_HEADERS,
                    data={"task_id": task_id, "variant_index": str(idx)},
                    files={"file": (f"v{idx}.png", out_bytes, "image/png")},
                )
                self.assertEqual(ru.status_code, 200)
                outputs.append(ru.json())

            ws.send_json({"type": "task.result", "task_id": task_id, "outputs": outputs, "duration_ms": 12340})
            ack = ws.receive_json()
            self.assertEqual(ack["type"], "task.ack")
            ws.send_json({"type": "ping", "busy": False, "paused": False, "quarantined": False})
            pong = ws.receive_json()
            self.assertEqual(pong["type"], "pong")

        r_done = self.client.get(f"/api/v1/expand/tasks/{task_id}", headers=self.CLIENT_HEADERS)
        self.assertEqual(r_done.status_code, 200)
        body = r_done.json()
        self.assertEqual(body["status"], "succeeded")
        self.assertEqual(len(body["outputs"]), 3)
        self.assertEqual(body["duration_ms"], 12340)

        # 未携带令牌访问输出文件被拒绝（401），携带令牌可正常下载（200）
        self.assertEqual(self.client.get(body["outputs"][0]["url"]).status_code, 401)
        r_file = self.client.get(body["outputs"][0]["url"], headers=self.CLIENT_HEADERS)
        self.assertEqual(r_file.status_code, 200)
        self.assertGreater(len(r_file.content), 0)

    def test_worker_error_details_persisted_internally_and_sanitized_for_client(self) -> None:
        """验证 Worker 真实错误完整落库与记入 operation_logs，但向客户端返回脱敏文案，绝不透出内部详情。"""
        from backend import job_store

        orig_store_db = job_store._DB_PATH
        job_store._DB_PATH = ps_expand.DB_PATH
        try:
            job_store.init_db()
            ps_expand.init_ps_expand_tables()
            img = _make_png_bytes(200, 100)

            # 1. 未配置 token 时 503 不向客户端泄露环境变量名
            orig_token = settings.ps_expand_client_token
            settings.ps_expand_client_token = ""
            r_503 = self.client.get("/api/v1/expand/worker/status")
            settings.ps_expand_client_token = orig_token
            self.assertEqual(r_503.status_code, 503)
            self.assertNotIn("PS_EXPAND_CLIENT_TOKEN", r_503.text)

            # 2. Worker 上报 PS_AUTH_EXPIRED（含原始诊断信息），DB 与 operation_logs 保留全量详情，客户端响应脱敏
            r_sub = self.client.post(
                "/api/v1/expand/tasks",
                headers=self.CLIENT_HEADERS,
                files={"image": ("demo.png", img, "image/png")},
                data={"spec": json.dumps({"mode": "padding", "padding": {"top": 40, "right": 0, "bottom": 0, "left": 0}, "client_id": "design-mac:xuduo"})},
            )
            task_id = r_sub.json()["task_id"]
            raw_internal_msg = "订阅机 Adobe 账号未登录或登录已失效（IMS=ims_user_empty；PS #8007 用户取消了操作）"

            with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws:
                ws.send_json({"type": "worker.hello", "ps_version": "26.0.0", "worker_version": "1.0.0"})
                assigned = ws.receive_json()
                self.assertEqual(assigned["task_id"], task_id)
                ws.send_json({
                    "type": "task.error",
                    "task_id": task_id,
                    "error_code": "PS_AUTH_EXPIRED",
                    "error_message": raw_internal_msg,
                })
                ack = ws.receive_json()
                self.assertTrue(ack["accepted"])
                self.assertEqual(ack["status"], "failed")

            # 客户端查询：脱敏，不泄露任何内部/PS 原始错误
            client_res = self.client.get(f"/api/v1/expand/tasks/{task_id}", headers=self.CLIENT_HEADERS).json()
            self.assertEqual(client_res["status"], "failed")
            self.assertEqual(client_res["error_code"], "PS_AUTH_EXPIRED")
            self.assertEqual(client_res["error_message"], "扩图服务暂不可用，请联系管理员处理。")
            for leaked in ("Adobe", "IMS", "8007", "用户取消"):
                self.assertNotIn(leaked, client_res["error_message"])

            # 内部存储（expand_tasks & operation_logs）：完整保留真实原因供排查
            with ps_expand._get_conn() as conn:
                db_row = conn.execute(
                    "SELECT error_code, error_message FROM expand_tasks WHERE task_id = ?",
                    (task_id,),
                ).fetchone()
                log_row = conn.execute(
                    "SELECT payload FROM operation_logs WHERE action = 'ps_expand' ORDER BY rowid DESC LIMIT 1"
                ).fetchone()
            self.assertEqual(db_row["error_code"], "PS_AUTH_EXPIRED")
            self.assertEqual(db_row["error_message"], raw_internal_msg)
            log_payload = json.loads(log_row["payload"])
            self.assertEqual(log_payload["error_code"], "PS_AUTH_EXPIRED")
            self.assertEqual(log_payload["error_message"], raw_internal_msg)
        finally:
            job_store._DB_PATH = orig_store_db

    def test_generative_fill_mask_validation_and_end_to_end_dispatch(self) -> None:
        """验证选区局部生成/移除（generative_fill）：全白/全黑蒙版拦截、安全隔离、mask_url 下发与 3 变体交付。"""
        img = _make_png_bytes(200, 100)
        # 构造真实的单通道灰度局部蒙版（黑底 + 局部白色选区）
        partial_im = Image.new("L", (200, 100), 0)
        for x in range(40, 140):
            for y in range(20, 80):
                partial_im.putpixel((x, y), 255)
        buf_partial = io.BytesIO()
        partial_im.save(buf_partial, format="PNG")
        good_mask = buf_partial.getvalue()

        all_white_mask = _make_png_bytes(200, 100, color=(255, 255, 255))
        all_black_mask = _make_png_bytes(200, 100, color=(0, 0, 0))
        wrong_size_mask = _make_png_bytes(100, 100, color=(255, 255, 255))

        # 1. 缺少 mask 应拒收
        r_no_mask = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("demo.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "generative_fill", "prompt": "移除背景路人"})},
        )
        self.assertEqual(r_no_mask.status_code, 400)
        self.assertEqual(r_no_mask.json()["detail"]["error_code"], "INVALID_FILL_MASK")

        # 2. mask 尺寸与原图不一致应拒收
        r_bad_size = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={
                "image": ("demo.png", img, "image/png"),
                "mask": ("mask.png", wrong_size_mask, "image/png"),
            },
            data={"spec": json.dumps({"mode": "generative_fill", "prompt": ""})},
        )
        self.assertEqual(r_bad_size.status_code, 400)
        self.assertEqual(r_bad_size.json()["detail"]["error_code"], "INVALID_FILL_MASK")

        # 2.1 100% 全白蒙版（Ctrl+A 全选画布）应拒收，防止 PS in_painting 静默空跑
        r_all_white = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={
                "image": ("demo.png", img, "image/png"),
                "mask": ("mask.png", all_white_mask, "image/png"),
            },
            data={"spec": json.dumps({"mode": "generative_fill", "prompt": "一朵花"})},
        )
        self.assertEqual(r_all_white.status_code, 400)
        self.assertEqual(r_all_white.json()["detail"]["error_code"], "INVALID_FILL_MASK")
        self.assertIn("全选整张画布", r_all_white.json()["detail"]["error_message"])

        # 2.2 100% 全黑蒙版（空白无选区）应拒收
        r_all_black = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={
                "image": ("demo.png", img, "image/png"),
                "mask": ("mask.png", all_black_mask, "image/png"),
            },
            data={"spec": json.dumps({"mode": "generative_fill", "prompt": ""})},
        )
        self.assertEqual(r_all_black.status_code, 400)
        self.assertEqual(r_all_black.json()["detail"]["error_code"], "INVALID_FILL_MASK")

        # 3. 合法局部蒙版提交（支持留空 prompt 自然移除）并走完整 Worker 派单与回传闭环
        r_ok = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={
                "image": ("demo.png", img, "image/png"),
                "mask": ("mask.png", good_mask, "image/png"),
            },
            data={"spec": json.dumps({"mode": "generative_fill", "prompt": "", "client_id": "mac:designer"})},
        )
        self.assertEqual(r_ok.status_code, 202)
        task_id = r_ok.json()["task_id"]

        # 客户端不得直接下载内部 mask.png
        r_forbid = self.client.get(f"/api/v1/expand/files/{task_id}/mask.png", headers=self.CLIENT_HEADERS)
        self.assertEqual(r_forbid.status_code, 403)

        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws:
            ws.send_json({"type": "worker.hello", "ps_version": "26.0.0", "worker_version": "1.1.0"})
            assigned = ws.receive_json()
            self.assertEqual(assigned["task_id"], task_id)
            self.assertEqual(assigned["spec"]["mode"], "generative_fill")
            self.assertTrue(assigned["mask_url"].endswith("/mask.png"))

            # Worker 可用 X-Worker-Token 正常下载 mask_url
            r_dl_mask = self.client.get(assigned["mask_url"], headers=self.WORKER_HEADERS)
            self.assertEqual(r_dl_mask.status_code, 200)
            self.assertEqual(r_dl_mask.content, good_mask)

            # Worker 上传 1 份共享 PSD + 3 张预览图并交付结果
            fake_psd = b"8BPS" + b"\x00\x01" + b"\x00" * 30
            r_psd = self.client.post(
                assigned["upload_url"],
                headers=self.WORKER_HEADERS,
                data={"task_id": task_id, "variant_index": "0", "artifact_type": "psd"},
                files={"file": ("v0.psd", fake_psd, "application/octet-stream")},
            )
            self.assertEqual(r_psd.status_code, 200)
            psd_url = r_psd.json()["url"]

            outputs = []
            for idx in range(3):
                r_prev = self.client.post(
                    assigned["upload_url"],
                    headers=self.WORKER_HEADERS,
                    data={"task_id": task_id, "variant_index": str(idx), "artifact_type": "preview"},
                    files={"file": (f"v{idx}.png", img, "image/png")},
                )
                self.assertEqual(r_prev.status_code, 200)
                body = r_prev.json()
                outputs.append({
                    "variant_index": idx,
                    "url": body["url"],
                    "psd_url": psd_url,
                    "width": body["width"],
                    "height": body["height"],
                    "size_bytes": body["size_bytes"],
                    "psd_size_bytes": len(fake_psd),
                })

            ws.send_json({
                "type": "task.result",
                "task_id": task_id,
                "outputs": outputs,
                "requested_variants": 3,
                "variants_complete": True,
                "duration_ms": 14200,
            })
            ack = ws.receive_json()
            self.assertTrue(ack["accepted"])

        client_res = self.client.get(f"/api/v1/expand/tasks/{task_id}", headers=self.CLIENT_HEADERS).json()
        self.assertEqual(client_res["status"], "succeeded")
        self.assertEqual(len(client_res["outputs"]), 3)

    def test_generative_upscale_validation_and_unsupported_error(self) -> None:
        """验证生成式放大（generative_upscale）：倍率校验、单输出与 PS 版本不支持错误提示。"""
        img = _make_png_bytes(400, 300)

        # 非法倍率 3x 拒收
        r_bad = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("demo.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "generative_upscale", "scale": 3})},
        )
        self.assertEqual(r_bad.status_code, 400)

        # 合法 2x 放大任务
        r_ok = self.client.post(
            "/api/v1/expand/tasks",
            headers=self.CLIENT_HEADERS,
            files={"image": ("demo.png", img, "image/png")},
            data={"spec": json.dumps({"mode": "generative_upscale", "scale": 2, "client_id": "mac:designer2"})},
        )
        self.assertEqual(r_ok.status_code, 202)
        task_id = r_ok.json()["task_id"]

        with self.client.websocket_connect("/api/v1/expand/worker?worker_id=win-ps-01&token=test-worker-secret") as ws:
            ws.send_json({"type": "worker.hello", "ps_version": "26.0.0", "worker_version": "1.1.0"})
            assigned = ws.receive_json()
            self.assertEqual(assigned["task_id"], task_id)
            self.assertEqual(assigned["spec"]["mode"], "generative_upscale")
            self.assertEqual(assigned["spec"]["scale"], 2)
            self.assertEqual(assigned["spec"]["target_width"], 800)
            self.assertEqual(assigned["spec"]["target_height"], 600)
            self.assertFalse(assigned["spec"]["return_all_variants"])

            # 模拟订阅机 PS 26.0 上报 PS_UPSCALE_UNSUPPORTED
            ws.send_json({
                "type": "task.error",
                "task_id": task_id,
                "error_code": "PS_UPSCALE_UNSUPPORTED",
                "error_message": "PS 26.0 does not support generativeUpscale",
            })
            ack = ws.receive_json()
            self.assertTrue(ack["accepted"])

        res = self.client.get(f"/api/v1/expand/tasks/{task_id}", headers=self.CLIENT_HEADERS).json()
        self.assertEqual(res["status"], "failed")
        self.assertEqual(res["error_code"], "PS_UPSCALE_UNSUPPORTED")
        self.assertIn("PS 27+", res["error_message"])


    def test_cross_db_stats_sync_retry_backfill_idempotency_and_overview_filtering(self) -> None:
        """验收测试：8035 独立库 -> 8000 主库同步、断线补传、历史回填、幂等去重、重启持久、业务/探测/测试分离及时间筛选。"""
        import httpx
        from backend import job_store

        orig_store_db = job_store._DB_PATH
        orig_sync_url = settings.ps_expand_stats_sync_url
        orig_sync_secret = settings.ps_expand_stats_sync_secret
        main_db = Path(self._tmpdir.name) / "main_8000.db"
        expand_db = Path(self._tmpdir.name) / "expand_8035.db"
        try:
            # 8035 与 8000 使用完全独立的 SQLite 数据库
            ps_expand.DB_PATH = expand_db
            job_store._DB_PATH = main_db
            ps_expand.init_ps_expand_tables()
            job_store.init_db()

            now = time.time()
            old_ts = now - 10 * 86400
            old_iso = time.strftime("%Y-%m-%dT%H:%M:%S+08:00", time.localtime(old_ts))
            now_iso = ps_expand._now_iso()

            seed_rows = [
                ("exp_biz_ok_1", "succeeded", "design-mac:alice", "req-1", 12000, None, None, now_iso, now),
                ("exp_biz_fail_2", "failed", "design-win:bob", "req-2", 0, "PS_AUTH_EXPIRED", "订阅机 Adobe 账号掉登录（IMS=empty）", now_iso, now),
                ("exp_biz_old_3", "succeeded", "design-mac:alice", "req-3", 18000, None, None, old_iso, old_ts),
                ("exp_probe_4", "succeeded", "hourly-probe:monitor", "probe-1", 8000, None, None, now_iso, now),
                ("exp_test_5", "timeout", "mac-dev:smoke-test", "test-1", 0, "PS_EXEC_TIMEOUT", "test timeout", now_iso, now),
            ]
            with ps_expand._get_conn() as conn:
                for tid, st, cid, req_id, dur, ecode, emsg, c_iso, u_ts in seed_rows:
                    conn.execute(
                        """
                        INSERT INTO expand_tasks (
                            task_id, status, stage, client_id, client_request_id, worker_id,
                            input_filename, spec_json, outputs_json, requested_variants,
                            variants_complete, duration_ms, error_code, error_message,
                            created_at, finished_at, updated_ts
                        ) VALUES (?, ?, 'done', ?, ?, 'win-ps-01', 'input.png', ?, '[{"variant_index":0}]', 3, 1, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            tid, st, cid, req_id,
                            json.dumps({"source_width": 800, "source_height": 800, "target_width": 1200, "target_height": 800}),
                            dur, ecode, emsg, c_iso, c_iso, u_ts,
                        ),
                    )
                conn.commit()

            settings.ps_expand_stats_sync_url = "http://main-8000.local"
            settings.ps_expand_stats_sync_secret = "sync-secret-123"

            # 1) 模拟 8000 断线：同步失败不抛异常、不影响业务、保留待补传
            def _failing_handler(request: httpx.Request) -> httpx.Response:
                return httpx.Response(503, text="main server down")

            fail_res = asyncio.run(
                ps_expand.sync_pending_expand_stats(http_transport=httpx.MockTransport(_failing_handler))
            )
            self.assertEqual(fail_res["synced"], 0)
            self.assertEqual(fail_res["failed"], 5)
            self.assertEqual(fail_res["remaining"], 5)

            # 2) 8000 恢复后自动断线补传 + 历史回填
            def _live_main_handler(request: httpx.Request) -> httpx.Response:
                r = self.client.post(
                    request.url.path,
                    content=request.content,
                    headers={
                        "Content-Type": "application/json",
                        "X-Expand-Sync-Token": request.headers.get("X-Expand-Sync-Token", ""),
                    },
                )
                return httpx.Response(r.status_code, content=r.content, headers={"content-type": "application/json"})

            ok_res = asyncio.run(
                ps_expand.sync_pending_expand_stats(http_transport=httpx.MockTransport(_live_main_handler))
            )
            self.assertEqual(ok_res["synced"], 5)
            self.assertEqual(ok_res["remaining"], 0)

            # 3) 强制重复回填（幂等去重）：主库不重复计数、operation_logs 不重复写入
            dup_res = asyncio.run(
                ps_expand.sync_pending_expand_stats(
                    force_backfill=True,
                    http_transport=httpx.MockTransport(_live_main_handler),
                )
            )
            self.assertEqual(dup_res["synced"], 5)
            with job_store._connect() as conn:
                rec_cnt = conn.execute("SELECT COUNT(*) AS c FROM ps_expand_stats_records").fetchone()["c"]
                op_cnt = conn.execute("SELECT COUNT(*) AS c FROM operation_logs WHERE action = 'ps_expand'").fetchone()["c"]
            self.assertEqual(rec_cnt, 5)
            self.assertEqual(op_cnt, 3)

            # 4) 模拟主服务重启（重新执行 init_db）后不丢记录
            job_store.init_db()

            # 5) 校验 24h 时间筛选：只含今天的 2 条业务任务（1 成功 1 失败），不含 10 天前记录、不含探测/测试
            ov_24h = job_store.load_admin_overview(hours=24)
            self.assertEqual(ov_24h["summary"]["total"], 2)
            self.assertEqual(ov_24h["summary"]["done"], 1)
            self.assertEqual(ov_24h["summary"]["failed"], 1)
            self.assertEqual(ov_24h["ps_expand"]["total"], 2)
            self.assertEqual(ov_24h["ps_expand"]["succeeded"], 1)
            self.assertEqual(ov_24h["ps_expand"]["failed"], 1)
            self.assertEqual(ov_24h["ps_expand"]["timeout"], 0)
            self.assertEqual(ov_24h["ps_expand"]["success_rate"], 50.0)
            self.assertEqual(ov_24h["ps_expand"]["avg_duration_ms"], 12000)
            self.assertEqual(ov_24h["ps_expand"]["probe"]["total"], 1)
            self.assertEqual(ov_24h["ps_expand"]["probe"]["succeeded"], 1)
            self.assertEqual(ov_24h["ps_expand"]["test"]["total"], 1)
            self.assertEqual(ov_24h["ps_expand"]["test"]["timeout"], 1)
            self.assertEqual(len(ov_24h["ps_expand"]["recent_failures"]), 1)
            f0 = ov_24h["ps_expand"]["recent_failures"][0]
            self.assertEqual(f0["task_id"], "exp_biz_fail_2")
            self.assertEqual(f0["error_code"], "PS_AUTH_EXPIRED")
            self.assertIn("Adobe 账号掉登录", f0["error_message"])
            bk_map = {item["type"]: item["total"] for item in ov_24h["breakdown"]}
            self.assertEqual(bk_map["ps_expand"], 2)

            # 6) 校验「所有时间」(hours=0)：包含 10 天前的第 3 条业务记录，平均耗时 (12000+18000)/2 = 15000
            ov_all = job_store.load_admin_overview(hours=0)
            self.assertEqual(ov_all["summary"]["total"], 3)
            self.assertEqual(ov_all["ps_expand"]["total"], 3)
            self.assertEqual(ov_all["ps_expand"]["succeeded"], 2)
            self.assertEqual(ov_all["ps_expand"]["avg_duration_ms"], 15000)
            by_client = {c["client_id"]: c for c in ov_all["ps_expand"]["by_client"]}
            self.assertEqual(by_client["design-mac:alice"]["total"], 2)
            self.assertEqual(by_client["design-win:bob"]["failed"], 1)
        finally:
            job_store._DB_PATH = orig_store_db
            settings.ps_expand_stats_sync_url = orig_sync_url
            settings.ps_expand_stats_sync_secret = orig_sync_secret


    def test_empty_or_malformed_sync_ack_keeps_records_unsynced(self) -> None:
        """回归测试：主服务返回空 accepted_ids 或非法响应格式时绝不标为已同步，仅确认明确返回的 task_id。"""
        import httpx

        orig_sync_url = settings.ps_expand_stats_sync_url
        orig_sync_secret = settings.ps_expand_stats_sync_secret
        try:
            now = time.time()
            now_iso = ps_expand._now_iso()
            with ps_expand._get_conn() as conn:
                for tid in ("exp_ack_1", "exp_ack_2"):
                    conn.execute(
                        """
                        INSERT INTO expand_tasks (
                            task_id, status, stage, client_id, client_request_id, worker_id,
                            input_filename, spec_json, outputs_json, requested_variants,
                            variants_complete, duration_ms, created_at, finished_at, updated_ts
                        ) VALUES (?, 'succeeded', 'done', 'design-mac:alice', 'r', 'win-ps-01', 'in.png', '{}', '[]', 3, 1, 5000, ?, ?, ?)
                        """,
                        (tid, now_iso, now_iso, now),
                    )
                conn.commit()

            settings.ps_expand_stats_sync_url = "http://main-8000.local"
            settings.ps_expand_stats_sync_secret = "sync-secret-123"

            # 1) 空 accepted_ids：必须全部保留 stats_synced=0，不标成功
            res_empty = asyncio.run(
                ps_expand.sync_pending_expand_stats(
                    http_transport=httpx.MockTransport(
                        lambda req: httpx.Response(200, json={"ok": True, "accepted_ids": [], "inserted": 0})
                    )
                )
            )
            self.assertEqual(res_empty["synced"], 0)
            self.assertEqual(res_empty["failed"], 2)
            self.assertEqual(res_empty["remaining"], 2)

            # 2) 响应格式错误（缺少 accepted_ids 数组）：必须全部保留 stats_synced=0
            res_bad = asyncio.run(
                ps_expand.sync_pending_expand_stats(
                    http_transport=httpx.MockTransport(
                        lambda req: httpx.Response(200, json={"ok": True})
                    )
                )
            )
            self.assertEqual(res_bad["synced"], 0)
            self.assertEqual(res_bad["remaining"], 2)

            # 3) 仅部分确认：只把明确返回的 exp_ack_1 标为已同步，exp_ack_2 继续待补传
            res_partial = asyncio.run(
                ps_expand.sync_pending_expand_stats(
                    max_batches=1,
                    http_transport=httpx.MockTransport(
                        lambda req: httpx.Response(200, json={"ok": True, "accepted_ids": ["exp_ack_1"]})
                    ),
                )
            )
            self.assertEqual(res_partial["synced"], 1)
            self.assertEqual(res_partial["failed"], 1)
            self.assertEqual(res_partial["remaining"], 1)
            with ps_expand._get_conn() as conn:
                rows = {
                    r["task_id"]: int(r["stats_synced"] or 0)
                    for r in conn.execute("SELECT task_id, stats_synced FROM expand_tasks").fetchall()
                }
            self.assertEqual(rows["exp_ack_1"], 1)
            self.assertEqual(rows["exp_ack_2"], 0)
        finally:
            settings.ps_expand_stats_sync_url = orig_sync_url
            settings.ps_expand_stats_sync_secret = orig_sync_secret

    def test_sweep_once_does_not_block_on_slow_stats_sync(self) -> None:
        """回归测试：即使统计同步锁被长时间占用，sweep_once() 超时巡检也不得被阻塞。"""
        orig_sync_url = settings.ps_expand_stats_sync_url
        orig_sync_secret = settings.ps_expand_stats_sync_secret
        try:
            settings.ps_expand_stats_sync_url = "http://main-8000.local"
            settings.ps_expand_stats_sync_secret = "sync-secret-123"

            now = time.time()
            now_iso = ps_expand._now_iso()
            with ps_expand._get_conn() as conn:
                conn.execute(
                    """
                    INSERT INTO expand_tasks (
                        task_id, status, stage, client_id, client_request_id, worker_id,
                        input_filename, spec_json, outputs_json, requested_variants,
                        variants_complete, duration_ms, created_at, started_at, updated_ts
                    ) VALUES ('exp_stale_proc', 'processing', 'expanding', 'design-mac:alice', 'r', 'win-ps-01', 'in.png', '{}', '[]', 3, 1, 0, ?, ?, ?)
                    """,
                    (now_iso, now - 600, now - 600),
                )
                conn.commit()

            async def _run_check() -> float:
                # 模拟后台统计同步正持有锁且长时间阻塞
                lock = ps_expand._get_stats_sync_lock()
                await lock.acquire()
                try:
                    t0 = time.monotonic()
                    await asyncio.wait_for(ps_expand.coordinator.sweep_once(), timeout=1.0)
                    elapsed = time.monotonic() - t0
                finally:
                    lock.release()
                # 等待任何非阻塞触发的后台同步任务取消/清理，避免残留 pending task
                if ps_expand._stats_sync_task and not ps_expand._stats_sync_task.done():
                    ps_expand._stats_sync_task.cancel()
                    await asyncio.gather(ps_expand._stats_sync_task, return_exceptions=True)
                return elapsed

            elapsed = asyncio.run(_run_check())
            self.assertLess(elapsed, 0.5)
            with ps_expand._get_conn() as conn:
                st = conn.execute("SELECT status FROM expand_tasks WHERE task_id = 'exp_stale_proc'").fetchone()["status"]
            self.assertEqual(st, "timeout")
        finally:
            settings.ps_expand_stats_sync_url = orig_sync_url
            settings.ps_expand_stats_sync_secret = orig_sync_secret

    def test_explicit_test_and_probe_spec_markers_excluded_from_business_and_op_logs(self) -> None:
        """验证 spec 中显式标记 is_test / record_kind=probe 会被保留，不计入业务统计、任务中心与 operation_logs。"""
        from backend import job_store

        orig_store_db = job_store._DB_PATH
        job_store._DB_PATH = ps_expand.DB_PATH
        try:
            job_store.init_db()
            ps_expand.init_ps_expand_tables()
            img = _make_png_bytes(200, 100)

            r_test = self.client.post(
                "/api/v1/expand/tasks",
                headers=self.CLIENT_HEADERS,
                files={"image": ("demo.png", img, "image/png")},
                data={
                    "spec": json.dumps(
                        {
                            "mode": "padding",
                            "padding": {"top": 40, "right": 0, "bottom": 0, "left": 0},
                            "client_id": "design-mac:xuduo",
                            "is_test": True,
                        }
                    )
                },
            )
            self.assertEqual(r_test.status_code, 202)
            tid_test = r_test.json()["task_id"]

            r_probe = self.client.post(
                "/api/v1/expand/tasks",
                headers=self.CLIENT_HEADERS,
                files={"image": ("demo.png", img, "image/png")},
                data={
                    "spec": json.dumps(
                        {
                            "mode": "padding",
                            "padding": {"top": 40, "right": 0, "bottom": 0, "left": 0},
                            "client_id": "design-mac:ops",
                            "record_kind": "probe",
                        }
                    )
                },
            )
            self.assertEqual(r_probe.status_code, 202)
            tid_probe = r_probe.json()["task_id"]

            # 结束两条任务，验证不写 operation_logs，且归类为 test / probe
            ps_expand.coordinator._claim_next_queued_task("win-ps-01")
            ps_expand.coordinator._mark_task_timeout(tid_test, "manual test timeout")
            ps_expand.coordinator._claim_next_queued_task("win-ps-01")
            ps_expand.coordinator._mark_task_timeout(tid_probe, "probe timeout")

            with ps_expand._get_conn() as conn:
                op_cnt = conn.execute("SELECT COUNT(*) AS c FROM operation_logs WHERE action = 'ps_expand'").fetchone()["c"]
            self.assertEqual(op_cnt, 0)

            stats = job_store.load_admin_stats()["ps_expand"]
            self.assertEqual(stats["total"], 0)
            self.assertEqual(stats["test"]["total"], 1)
            self.assertEqual(stats["probe"]["total"], 1)

            tasks, total = job_store.load_admin_tasks(task_type="ps_expand")
            self.assertEqual(total, 0)
            self.assertEqual(tasks, [])
        finally:
            job_store._DB_PATH = orig_store_db


if __name__ == "__main__":
    unittest.main()
