"""Image operation tools for Agent v3: matting, fill_background, upscale, vectorize, split_layers, outpaint, outfit_change, find_product_images."""
from __future__ import annotations

import asyncio
import math
import time
import uuid
from pathlib import Path
from typing import Any, Literal
from urllib.parse import quote

from fastapi import HTTPException
from PIL import Image, ImageColor
from pydantic_ai import Agent, ModelRetry, RunContext

from ... import outfit_change as outfit_mod
from ...ai_image import can_route_image_via_sub2api
from ...config import settings
from ...job_store import load_ai_image_job
from ...usage_quota import QuotaExceededError, SUB2API_IMAGE_HINT, check_user_quota
from .. import compiler, gates, receipts, store
from ..runtime import WorkspaceDeps
from .generate import JOB_MAX_WAIT_SECONDS, JOB_POLL_SECONDS, _job_terminal, _main, execute_single_image_job

OPERATIONS = {
    "remove_background": ("matting", "抠图"),
    "upscale_image": ("upscale", "高清放大"),
    "vectorize_image": ("vectorize", "转矢量图"),
    "split_layers": ("layer_extract", "拆分 PSD 图层"),
}
MAX_LIBRARY_IMAGES = 6
MAX_SKU_ANGLES = 3


def _source(deps: WorkspaceDeps, image_id: str) -> dict[str, Any]:
    art = store.get_artifact(image_id.strip(), deps.user_id, session_id=deps.session_id)
    if not art:
        raise ModelRetry(f"找不到图片 {image_id}，请使用工作区列表中的真实图片 ID。")
    if not Path(str(art.get("path") or "")).is_file():
        raise ModelRetry(f"图片 {image_id} 的文件已不存在。")
    return art


def _agent_meta(deps: WorkspaceDeps, call_id: str, label: str) -> dict[str, Any]:
    return {
        "source": "agent3",
        "session_id": deps.session_id,
        "turn_id": deps.turn_id,
        "tool_call_id": call_id,
        "label": label,
    }


async def _wait_job(deps: WorkspaceDeps, call_id: str, job_id: str, label: str) -> dict | None:
    waited, last = 0.0, -1
    while True:
        job = load_ai_image_job(job_id)
        if _job_terminal(job):
            return job
        if waited > JOB_MAX_WAIT_SECONDS:
            return None
        progress = int((job or {}).get("progress") or 0)
        if progress != last:
            last = progress
            await deps.bus.emit_ui("tool.progress", {"call_id": call_id, "message": f"{label}中… {progress}%"})
        await asyncio.sleep(JOB_POLL_SECONDS)
        waited += JOB_POLL_SECONDS


async def _deliver_job(deps: WorkspaceDeps, job: dict | None, *, label: str) -> dict[str, Any]:
    if job is None:
        return {"error": f"{label}超时，任务仍在后台处理，完成后会自动补回到对话里"}
    if job["status"] != "done":
        return {"error": str(job.get("error") or f"{label}失败")[:200]}
    registered = receipts.create_job_artifact(job)
    if registered:
        artifact, event = registered
        await deps.bus.publish_persisted_ui(event)
    else:
        artifact = store.find_job_artifact(job["id"])
    if not artifact:
        return {"error": f"{label}完成但产物登记失败"}
    if artifact["kind"] == "file":
        out: dict[str, Any] = {
            "files": [{
                "id": artifact["id"],
                "url": artifact["url"],
                "name": Path(artifact["path"] or artifact["url"]).name,
                "label": label,
            }]
        }
        if "layer_count" in (artifact.get("meta") or {}):
            out["layer_count"] = artifact["meta"]["layer_count"]
        return out
    return {"images": [{"id": artifact["id"], "url": artifact["url"], "label": label}]}


async def _run_operation(
    ctx: RunContext[WorkspaceDeps],
    tool_name: str,
    image_id: str,
    *,
    scale: int | None = None,
) -> dict[str, Any]:
    deps = ctx.deps
    call_id = ctx.tool_call_id or f"op_{uuid.uuid4().hex[:10]}"
    operation, label = OPERATIONS[tool_name]
    source = _source(deps, image_id)

    await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": tool_name, "args": {}})
    started = time.monotonic()
    job_id = uuid.uuid4().hex
    try:
        _main().start_image_operation(
            deps.user,
            operation,
            job_id,
            Path(source["path"]),
            source["url"],
            scale=scale,
            extra_meta=_agent_meta(deps, call_id, label),
        )
    except HTTPException as exc:
        err = {"error": str(exc.detail)}
        await deps.bus.emit_ui(
            "tool.finished",
            {"call_id": call_id, "tool": tool_name, "ok": False, "result": err, "duration_ms": int((time.monotonic() - started) * 1000)},
        )
        return err

    out = await _deliver_job(deps, await _wait_job(deps, call_id, job_id, label), label=label)
    ok = not bool(out.get("error"))
    await deps.bus.emit_ui(
        "tool.finished",
        {"call_id": call_id, "tool": tool_name, "ok": ok, "result": out, "duration_ms": int((time.monotonic() - started) * 1000)},
    )
    return out


def _outpaint_geometry(width: int, height: int, ratio: str, expand_percent: float, limits: dict, direction: str) -> dict:
    new_w, new_h = float(width), float(height)
    if ratio and ratio != "auto":
        a, b = (float(x) for x in ratio.split(":"))
        if new_w / new_h < a / b:
            new_w = new_h * a / b
        else:
            new_h = new_w * b / a
    grow = 1 + max(0.0, min(float(expand_percent or 0), 100.0)) / 100
    if direction in ("left", "right"):
        new_w *= grow
    elif direction in ("top", "bottom"):
        new_h *= grow
    else:
        new_w, new_h = new_w * grow, new_h * grow
    scale = min(
        1.0,
        limits["max_width"] / new_w,
        limits["max_height"] / new_h,
        math.sqrt(limits["max_area_pixels"] / (new_w * new_h)),
    )
    pw, ph = max(1, int(width * scale)), max(1, int(height * scale))
    ew, eh = int(new_w * scale), int(new_h * scale)
    left, top = (ew - pw) // 2, (eh - ph) // 2
    if direction == "left":
        left = ew - pw
    elif direction == "right":
        left = 0
    elif direction == "top":
        top = eh - ph
    elif direction == "bottom":
        top = 0
    return {
        "processing_width": pw,
        "processing_height": ph,
        "outpaint": {"left": left, "right": ew - pw - left, "top": top, "bottom": eh - ph - top},
    }


def _fill_bg_sync(src: Path, out: Path, rgb: tuple[int, int, int]) -> bool:
    with Image.open(src) as img:
        rgba = img.convert("RGBA")
    if rgba.getchannel("A").getextrema()[0] == 255:
        return False
    canvas = Image.new("RGBA", rgba.size, (*rgb, 255))
    canvas.alpha_composite(rgba)
    out.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(out)
    return True


_ASSET_TYPE_ALIASES: dict[str, str] = {
    "white": "white",
    "white_base": "white",
    "白底": "white",
    "白底图": "white",
    "png": "png",
    "透明": "png",
    "透明图": "png",
    "透明png": "png",
    "抠图": "png",
    "white2x": "white2x",
    "white_basex2": "white2x",
    "一双鞋": "white2x",
    "一双鞋角度": "white2x",
    "双鞋": "white2x",
    "shadow": "shadow",
    "png_shadow": "shadow",
    "阴影": "shadow",
    "阴影图": "shadow",
    "model": "model",
    "model_images": "model",
    "模特": "model",
    "模特图": "model",
}

_SLOT_ALIASES: dict[str, str] = {
    "帽子": "hat", "头饰": "hat", "眼镜": "glasses", "墨镜": "glasses",
    "上衣": "top", "T恤": "top", "卫衣": "top", "衬衫": "top",
    "外套": "outerwear", "夹克": "outerwear", "羽绒服": "outerwear", "冲锋衣": "outerwear",
    "连衣裙": "dress", "裙子": "dress", "连体衣": "dress",
    "裤子": "bottom", "裤装": "bottom", "下装": "bottom", "半裙": "bottom", "短裤": "bottom",
    "袜子": "socks", "鞋": "shoes", "鞋子": "shoes", "跑鞋": "shoes", "运动鞋": "shoes",
    "包": "bag", "背包": "bag", "配饰": "accessory", "其他": "other",
}


def _normalize_asset_type(raw: str) -> str:
    key = (raw or "").strip().lower().replace(" ", "")
    if not key:
        return ""
    if key in _ASSET_TYPE_ALIASES:
        return _ASSET_TYPE_ALIASES[key]
    for canonical, label in outfit_mod.ASSET_TYPE_LABELS.items():
        if key == label.lower():
            return canonical
    return key


def _normalize_slots(raw_slots: list[str] | None) -> list[str]:
    out: list[str] = []
    for raw in raw_slots or []:
        tok = str(raw or "").strip()
        low = tok.lower()
        canonical = low if low in outfit_mod.GARMENT_SLOTS else _SLOT_ALIASES.get(tok) or _SLOT_ALIASES.get(low)
        if canonical and canonical not in out:
            out.append(canonical)
    return out


def register(agent: Agent[WorkspaceDeps, object]) -> None:
    @agent.tool
    async def remove_background(ctx: RunContext[WorkspaceDeps], image_id: str) -> dict[str, Any]:
        """抠图：去掉图片背景得到透明底 PNG。"""
        return await _run_operation(ctx, "remove_background", image_id)

    @agent.tool
    async def upscale_image(
        ctx: RunContext[WorkspaceDeps],
        image_id: str,
        scale: Literal[2, 4] = 2,
    ) -> dict[str, Any]:
        """高清放大：将已有图片放大 2 倍或 4 倍，提高清晰度且不改变内容。"""
        return await _run_operation(ctx, "upscale_image", image_id, scale=scale)

    @agent.tool
    async def vectorize_image(ctx: RunContext[WorkspaceDeps], image_id: str) -> dict[str, Any]:
        """转矢量图：将图片转为 SVG 文件供下载（适合 logo、图标、简单图形）。"""
        return await _run_operation(ctx, "vectorize_image", image_id)

    @agent.tool
    async def split_layers(ctx: RunContext[WorkspaceDeps], image_id: str) -> dict[str, Any]:
        """拆分 PSD 图层：将图片拆成可编辑的分层 PSD 文件供下载。"""
        return await _run_operation(ctx, "split_layers", image_id)

    @agent.tool
    async def fill_background(
        ctx: RunContext[WorkspaceDeps],
        image_id: str,
        color: str = "#FFFFFF",
    ) -> dict[str, Any]:
        """换底色：给透明底图片铺纯色背景（默认白底 #FFFFFF），本地处理不计费。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"bg_{uuid.uuid4().hex[:10]}"
        source = _source(deps, image_id)
        try:
            rgb = ImageColor.getrgb(color.strip())[:3]
        except ValueError as exc:
            raise ModelRetry(f"颜色 {color} 无法识别，请使用 #FFFFFF 格式。") from exc

        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "fill_background", "args": {}})
        started = time.monotonic()
        job_id = uuid.uuid4().hex
        out = settings.output_path / "ai-images" / deps.user_id / "background" / f"{job_id}.png"
        ok_fill = await asyncio.to_thread(_fill_bg_sync, Path(source["path"]), out, rgb)
        if not ok_fill:
            raise ModelRetry("该图片没有透明区域，请先调用 remove_background 抠图后再换底色。")

        url = f"/ai-images/{quote(deps.user_id)}/background/{quote(out.name)}"
        label = "白底图" if rgb == (255, 255, 255) else "换底色"
        registered = store.register_job_artifact(
            job_id,
            deps.turn_id,
            lambda a: {"call_id": call_id, "recovered": False, "artifact": receipts._public_artifact(a)},
            session_id=deps.session_id,
            user_id=deps.user_id,
            url=url,
            path=str(out),
            label=label,
            source_tool_call_id=call_id,
            meta={"operation": "fill_background"},
        )
        assert registered is not None
        artifact, event = registered
        await deps.bus.publish_persisted_ui(event)
        res = {"images": [{"id": artifact["id"], "url": url, "label": label}]}
        await deps.bus.emit_ui(
            "tool.finished",
            {"call_id": call_id, "tool": "fill_background", "ok": True, "result": res, "duration_ms": int((time.monotonic() - started) * 1000)},
        )
        return res

    @agent.tool
    async def outpaint_image(
        ctx: RunContext[WorkspaceDeps],
        image_id: str,
        aspect_ratio: str = "auto",
        expand_percent: float = 0,
        direction: Literal["center", "left", "right", "top", "bottom"] = "center",
    ) -> dict[str, Any]:
        """扩图：在原图四周或单侧补画内容（仅在用户明确要求扩图时使用）。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"out_{uuid.uuid4().hex[:10]}"
        main = _main()
        if not (settings.bfl_outpainting_enabled and settings.bfl_api_key.strip()) or main._outpainting_configuration_error():
            return {"error": "扩图服务暂未开通，请联系管理员"}
        if aspect_ratio not in gates.ALL_ASPECT_RATIOS:
            raise ModelRetry(f"aspect_ratio 只能是 {', '.join(gates.ALL_ASPECT_RATIOS)}")
        if aspect_ratio == "auto" and expand_percent <= 0:
            raise ModelRetry("请提供目标比例 aspect_ratio 或扩展比例 expand_percent。")
        source = _source(deps, image_id)
        with Image.open(source["path"]) as img:
            width, height = img.size
        mode = settings.bfl_outpainting_mode
        body = _outpaint_geometry(width, height, aspect_ratio, expand_percent, main._outpainting_effective_limits(mode), direction)
        if not any(body["outpaint"].values()):
            raise ModelRetry("原图已经是该比例，请提供 expand_percent 或 direction。")

        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "outpaint_image", "args": {"aspect_ratio": aspect_ratio}})
        started = time.monotonic()
        try:
            submitted = await main.submit_outpainting_job(
                deps.user,
                body,
                source=Path(source["path"]),
                source_kind="agent_artifact",
                source_image_url=source["url"],
                client_request_id=str(uuid.uuid4()),
                mode=mode,
                extra_meta=_agent_meta(deps, call_id, "扩图"),
            )
        except HTTPException as exc:
            err = {"error": str(exc.detail)}
            await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "outpaint_image", "ok": False, "result": err, "duration_ms": int((time.monotonic() - started) * 1000)})
            return err
        except Exception as exc:
            err = {"error": str(exc)[:200]}
            await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "outpaint_image", "ok": False, "result": err, "duration_ms": int((time.monotonic() - started) * 1000)})
            return err

        out = await _deliver_job(deps, await _wait_job(deps, call_id, submitted["job_id"], "扩图"), label="扩图")
        if out.get("images"):
            out["size"] = f"{submitted.get('expected_width')}×{submitted.get('expected_height')}"
        ok = not bool(out.get("error"))
        await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "outpaint_image", "ok": ok, "result": out, "duration_ms": int((time.monotonic() - started) * 1000)})
        return out

    @agent.tool
    async def find_product_images(
        ctx: RunContext[WorkspaceDeps],
        sku: str,
        asset_type: str = "",
        show: bool = True,
    ) -> dict[str, Any]:
        """素材库取图：按货号从公司商品素材库取出商品图。

        - `sku`: 商品货号（如 ARMX006-1）
        - `asset_type`: 可选筛选类型，支持 `white`（白底图）、`png`（透明图）、`white2x`（一双鞋角度）、`shadow`（阴影图）、`model`（模特图）；留空返回该货号全部类型。
        - `show`: True 展示到对话与画布，False 仅登记为参考图。
        """
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"lib_{uuid.uuid4().hex[:10]}"
        sku = sku.strip()
        norm_type = _normalize_asset_type(asset_type)
        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "find_product_images", "args": {"sku": sku, "asset_type": norm_type, "show": show}})
        started = time.monotonic()

        all_assets = await asyncio.to_thread(outfit_mod.list_sku_assets, sku)
        assets = [a for a in all_assets if a.get("asset_type") == norm_type] if norm_type else all_assets
        if not assets:
            kind = outfit_mod.ASSET_TYPE_LABELS.get(norm_type, asset_type or "商品图") if norm_type else "商品图"
            if norm_type and all_assets:
                avail = list(dict.fromkeys(
                    outfit_mod.ASSET_TYPE_LABELS.get(a.get("asset_type", ""), a.get("asset_type", ""))
                    for a in all_assets
                ))
                err = {
                    "error": f"素材库里没有找到货号 {sku} 的{kind}，但找到了：{'、'.join(avail)}",
                    "available_types": list(dict.fromkeys(a.get("asset_type", "") for a in all_assets)),
                }
            else:
                err = {"error": f"素材库里没有找到货号 {sku} 的{kind}，请确认货号或直接上传图片"}
            await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "find_product_images", "ok": False, "result": err, "duration_ms": int((time.monotonic() - started) * 1000)})
            return err

        images = []
        for asset in assets[:MAX_LIBRARY_IMAGES]:
            src = await asyncio.to_thread(outfit_mod.resolve_library_asset, asset["asset_type"], asset["path"])
            job_id = uuid.uuid4().hex
            out = settings.output_path / "ai-images" / deps.user_id / "library" / f"{job_id}{src.suffix.lower()}"
            out.parent.mkdir(parents=True, exist_ok=True)
            await asyncio.to_thread(out.write_bytes, await asyncio.to_thread(src.read_bytes))
            url = f"/ai-images/{quote(deps.user_id)}/library/{quote(out.name)}"
            label = f"{sku} {asset.get('type_label') or ''} {asset.get('angle') or ''}".strip()
            meta = {"operation": "library", "sku": sku, "asset_type": asset["asset_type"], "filename": src.name}
            if show:
                registered = store.register_job_artifact(
                    job_id,
                    deps.turn_id,
                    lambda a: {"call_id": call_id, "recovered": False, "artifact": receipts._public_artifact(a)},
                    session_id=deps.session_id,
                    user_id=deps.user_id,
                    url=url,
                    path=str(out),
                    label=label,
                    source_tool_call_id=call_id,
                    meta=meta,
                )
                assert registered is not None
                artifact, event = registered
                await deps.bus.publish_persisted_ui(event)
            else:
                artifact = store.create_artifact(
                    session_id=deps.session_id,
                    user_id=deps.user_id,
                    kind="library_ref",
                    url=url,
                    path=str(out),
                    label=label,
                    source_tool_call_id=call_id,
                    meta=meta,
                )
            images.append({"id": artifact["id"], "url": url, "label": label})

        out_res: dict[str, Any] = {"images": images} if show else {"references": images, "note": "仅作参考图，未展示"}
        if len(assets) > MAX_LIBRARY_IMAGES:
            out_res["note"] = (out_res.get("note", "") + f"；共找到 {len(assets)} 张，已取前 {MAX_LIBRARY_IMAGES} 张").lstrip("；")
        await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "find_product_images", "ok": True, "result": out_res if show else {}, "duration_ms": int((time.monotonic() - started) * 1000)})
        return out_res

    @agent.tool
    async def outfit_change(
        ctx: RunContext[WorkspaceDeps],
        person_image_id: str,
        garment_image_ids: list[str] | None = None,
        sku: str = "",
        slots: list[str] | None = None,
        extra_prompt: str = "",
    ) -> dict[str, Any]:
        """AI 换装：给人物照片换上指定服装（来自上传图或素材库货号），保持人物、姿势和背景不变。

        - `slots`: 可选替换部位列表，支持 `hat`/`glasses`/`top`/`outerwear`/`dress`/`bottom`/`socks`/`shoes`/`bag`/`accessory`/`other`（也兼容中文部位名）。
        """
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"vto_{uuid.uuid4().hex[:10]}"
        can_free = can_route_image_via_sub2api(gates.DEFAULT_IMAGE_MODEL, resolution="1K", variant="flare")
        try:
            check_user_quota(deps.user, action="AI 换装", allow_free_route=can_free, free_route_hint=SUB2API_IMAGE_HINT)
        except QuotaExceededError as exc:
            return {"error": exc.message, "code": "quota_exceeded"}

        person = _source(deps, person_image_id)
        valid_slots = _normalize_slots(slots)
        ref_bytes: list[tuple[bytes, str]] = [compiler.read_artifact_bytes(person)]
        ref_ids: list[str] = [person["id"]]
        references: list[dict[str, Any]] = []

        for idx, gid in enumerate(garment_image_ids or []):
            gart = _source(deps, gid)
            ref_bytes.append(compiler.read_artifact_bytes(gart))
            ref_ids.append(gart["id"])
            references.append({
                "source": "upload",
                "sku": "",
                "slot": valid_slots[0] if len(valid_slots) == 1 else "",
                "type_label": "用户图片",
                "angle": f"素材 {idx + 1}",
            })

        sku_clean = sku.strip()
        if sku_clean:
            assets = await asyncio.to_thread(outfit_mod.list_sku_assets, sku_clean)
            picked = [a for a in assets if a.get("asset_type") == "white"][:MAX_SKU_ANGLES] or assets[:MAX_SKU_ANGLES]
            if not picked:
                return {"error": f"素材库里没有找到货号 {sku_clean} 的商品图，请上传服装图片"}
            for asset in picked:
                path = await asyncio.to_thread(outfit_mod.resolve_library_asset, asset["asset_type"], asset["path"])
                ref_bytes.append((await asyncio.to_thread(path.read_bytes), path.name))
                references.append({
                    "source": "library",
                    "sku": sku_clean,
                    "slot": valid_slots[0] if len(valid_slots) == 1 else "",
                    "type_label": outfit_mod.ASSET_TYPE_LABELS.get(asset["asset_type"], asset["asset_type"]),
                    "angle": asset.get("angle") or "",
                })

        if len(ref_bytes) < 2:
            raise ModelRetry("换装需要服装图片：请提供 garment_image_ids 或货号 sku；若用户没有服装图，请先询问。")
        if len(ref_bytes) - 1 > outfit_mod.MAX_GARMENT_REFERENCES:
            raise ModelRetry(f"服装图最多 {outfit_mod.MAX_GARMENT_REFERENCES} 张。")

        prompt = outfit_mod.build_outfit_prompt(
            references=references,
            target_slots=valid_slots,
            extra_prompt=extra_prompt,
        )
        with Image.open(person["path"]) as img:
            size = outfit_mod.nearest_aspect_ratio(*img.size)
        ratio = size if size in gates.ALL_ASPECT_RATIOS else "auto"

        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "outfit_change", "args": {}})
        started = time.monotonic()
        compiled_task = compiler.CompiledImageTask(
            index=0,
            label="AI 换装",
            written_prompt=prompt,
            compiled_prompt=prompt,
            model=gates.DEFAULT_IMAGE_MODEL,
            aspect_ratio=ratio,
            resolution="1K",
            variant="flare",
            ref_ids=ref_ids,
            ref_bytes=ref_bytes,
            compiled_roles=[],
            user_requirements=[deps.user_turn_text] if deps.user_turn_text else [],
        )
        item_receipt = await execute_single_image_job(
            deps,
            call_id=call_id,
            task=compiled_task,
            group_id=None,
            group_type=None,
            extra_meta={"operation": "outfit-change", "outfit": {"skus": [sku_clean] if sku_clean else [], "target_slots": valid_slots}},
        )
        if item_receipt.status != "done":
            err = {"error": item_receipt.error or "换装失败"}
            await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "outfit_change", "ok": False, "result": err, "duration_ms": int((time.monotonic() - started) * 1000)})
            return err

        res = {"images": [{"id": item_receipt.artifact_id, "url": item_receipt.url, "label": "AI 换装", "model": item_receipt.model, **item_receipt.reference_details()}]}
        await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "outfit_change", "ok": True, "result": res, "duration_ms": int((time.monotonic() - started) * 1000)})
        return res
