"""Platform native Penpot special_compose tool for Agent v3."""
from __future__ import annotations

import asyncio
import logging
import time
import uuid
from typing import Any, Literal

from pydantic_ai import Agent, ModelRetry, RunContext

from .. import store
from ..runtime import WorkspaceDeps

logger = logging.getLogger(__name__)


def _main():
    from ... import main
    return main


def _pick_special_group(full: bool) -> list:
    templates = _main().list_templates()
    frames = [t for t in templates if (t.is_special_full if full else (t.is_special and not t.is_special_full))]
    if not frames:
        return []
    first = frames[0]
    return [t for t in frames if t.file_id == first.file_id and t.group_name == first.group_name]


def register(agent: Agent[WorkspaceDeps, object]) -> None:
    @agent.tool
    async def special_compose(
        ctx: RunContext[WorkspaceDeps],
        sku: str,
        name: str = "",
        time_text: str = "",
        route: Literal["auto", "normal", "full"] = "auto",
    ) -> dict[str, Any]:
        """平台原生功能：特殊品模板合成（Penpot 自动匹配货号素材与画板并导出套图和 ZIP）。

        - `sku`: 商品货号（必填）
        - `name`: 文案/商品名称
        - `time_text`: 发售时间（例如'7月8日 10点发售'，留空可省略）
        - `route`: auto 自动检测素材走普通或完整线路
        """
        from ...job_store import log_operation, save_special_job
        from ...models import (
            SpecialComposeJob,
            SpecialComposeRequest,
            SpecialFullComposeJob,
            SpecialFullComposeRequest,
        )
        from ...special_compose import detect_special_materials, run_special_compose
        from ...special_compose_full import run_special_full_compose

        deps = ctx.deps
        call_id = ctx.tool_call_id or f"spc_{uuid.uuid4().hex[:10]}"
        sku = sku.strip()
        if not sku:
            raise ModelRetry("缺少货号 sku，请先向用户询问货号。")

        await deps.bus.emit_ui(
            "tool.started",
            {"call_id": call_id, "tool": "special_compose", "args": {"sku": sku, "name": name}},
        )
        started = time.monotonic()

        async def step(message: str) -> None:
            await deps.bus.emit_ui("tool.progress", {"call_id": call_id, "message": message})

        main = _main()
        fields = {"name": name.strip(), "time": time_text.strip()}
        detect = await asyncio.to_thread(detect_special_materials, sku)
        if not detect.get("has_any_material"):
            err = {
                "error": detect.get("missing_message")
                or f"素材库中未找到货号「{sku}」的商品图片，已停止合成，避免输出空白图。请先核对货号是否正确，或将商品图放入素材库后再试。"
            }
            await deps.bus.emit_ui(
                "tool.finished",
                {"call_id": call_id, "tool": "special_compose", "ok": False, "result": err, "duration_ms": int((time.monotonic() - started) * 1000)},
            )
            return err

        if route == "auto":
            full = bool(detect.get("has_scene"))
            found = [
                n
                for n, k in (("Banner", "banner_found"), ("Poster", "poster_found"), ("Poster1", "poster1_found"))
                if detect.get(k)
            ]
            await step(f"检测素材：发现 {'、'.join(found)}，走完整线路" if full else "检测素材：未发现场景图，走普通线路")
        else:
            full = route == "full"

        try:
            group = await asyncio.to_thread(_pick_special_group, full)
        except Exception as exc:
            logger.warning("[agent3] special_compose template read failed: %s", exc)
            err = {"error": "读取模板服务失败，请稍后重试或联系管理员。"}
            await deps.bus.emit_ui(
                "tool.finished",
                {"call_id": call_id, "tool": "special_compose", "ok": False, "result": err, "duration_ms": int((time.monotonic() - started) * 1000)},
            )
            return err

        if not group:
            err = {"error": f"没有找到{'特殊品（完整）' if full else '特殊品'}模板"}
            await deps.bus.emit_ui(
                "tool.finished",
                {"call_id": call_id, "tool": "special_compose", "ok": False, "result": err, "duration_ms": int((time.monotonic() - started) * 1000)},
            )
            return err

        req_cls, job_cls, runner = (
            (SpecialFullComposeRequest, SpecialFullComposeJob, run_special_full_compose)
            if full
            else (SpecialComposeRequest, SpecialComposeJob, run_special_compose)
        )
        request = req_cls(
            file_id=group[0].file_id,
            page_id=group[0].page_id,
            frame_ids=[t.id for t in group],
            sku=sku,
            fields=fields,
            export_scale=2.0,
        )
        job = job_cls(
            id=str(uuid.uuid4()),
            user_id=deps.user_id,
            request=request,
            created_at=time.time(),
            source="agent3",
        )
        with main._jobs_lock:
            main._jobs[job.id] = job
        save_special_job(job)
        log_operation(
            user_id=deps.user_id,
            username=str(deps.user.get("username") or ""),
            action="compose",
            detail=f"kind=special sku={sku} source=agent3",
            payload=request.model_dump_json(),
        )
        await step(f"开始合成 {len(group)} 个画板")
        task = asyncio.create_task(asyncio.to_thread(runner, job))
        seen = 0
        while not task.done():
            await asyncio.sleep(1.5)
            lines = list(job.progress or [])
            for line in lines[seen:]:
                await step(str(line))
            seen = len(lines)
        await task

        if str(getattr(job.status, "value", job.status)) != "done":
            err = {"error": job.error or "特殊品合成失败"}
            await deps.bus.emit_ui(
                "tool.finished",
                {"call_id": call_id, "tool": "special_compose", "ok": False, "result": err, "duration_ms": int((time.monotonic() - started) * 1000)},
            )
            return err

        group_id = "grp_" + uuid.uuid4().hex[:8]
        images = []
        for i, image in enumerate(main._special_canvas_images(job)):
            local = main._resolve_public_asset_path(image.url)
            artifact = store.create_artifact(
                session_id=deps.session_id,
                user_id=deps.user_id,
                kind="image",
                url=image.url,
                path=str(local or ""),
                label=image.name,
                group_id=group_id,
                group_type="set",
                position=i,
                source_tool_call_id=call_id,
                meta={"special_job_id": job.id, "download_url": image.download_url},
            )
            await deps.bus.emit_ui(
                "artifact.created",
                {
                    "call_id": call_id,
                    "artifact": {
                        "id": artifact["id"],
                        "url": image.url,
                        "label": image.name,
                        "group_id": group_id,
                        "group_type": "set",
                        "position": i,
                        "kind": "image",
                    },
                },
            )
            images.append({"id": artifact["id"], "label": image.name, "url": image.url})

        warnings = [str(line) for line in (job.progress or []) if str(line).startswith("提示：")]
        result = {
            "flow": "特殊品（完整）" if full else "特殊品",
            "images": images,
            "zip_url": f"{'/special-compose-full' if full else '/special-compose'}/{job.id}/download-zip",
        }
        if warnings:
            result["warnings"] = warnings
        await deps.bus.emit_ui(
            "tool.finished",
            {
                "call_id": call_id,
                "tool": "special_compose",
                "ok": True,
                "result": result,
                "duration_ms": int((time.monotonic() - started) * 1000),
            },
        )
        return result
