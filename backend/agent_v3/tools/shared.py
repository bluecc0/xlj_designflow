"""Shared folder & price/copy audit tools for Agent v3 (reuses shared_folders, price_check, price_cards)."""
from __future__ import annotations

import asyncio
import time
import uuid
from pathlib import Path
from typing import Any
from urllib.parse import quote

from pydantic_ai import Agent, ModelRetry, RunContext

from ... import price_cards, price_check, shared_folders
from ...config import settings
from .. import receipts, store
from ..runtime import WorkspaceDeps

MAX_SHARED_IMAGES = 12
MAX_PRICE_IMAGES = 600
HEARTBEAT_SECONDS = 5


def _uploaded_images(deps: WorkspaceDeps) -> list[str]:
    return [a["id"] for a in store.list_artifacts(deps.session_id) if a["kind"] == "upload"]


def _has_table(deps: WorkspaceDeps, folder: str) -> bool:
    if any(a["kind"] == "table" for a in store.list_artifacts(deps.session_id)):
        return True
    try:
        return bool(shared_folders.find_files(deps.user, folder, shared_folders.TABLE_SUFFIXES, 1)[1])
    except shared_folders.SharedFolderError:
        return False


def _table_source(
    deps: WorkspaceDeps,
    source: str,
    folder: str = "",
    screenshots: list[str] | None = None,
) -> tuple[bytes, str]:
    src = str(source or "").strip()
    art = store.get_artifact(src, deps.user_id, session_id=deps.session_id) if src.startswith("img_") else None
    if not src:
        uploaded = next((a for a in reversed(store.list_artifacts(deps.session_id)) if a["kind"] == "table"), None)
        art = store.get_artifact(uploaded["id"], deps.user_id, session_id=deps.session_id) if uploaded else None
    if art:
        path = Path(str(art.get("path") or ""))
        if art["kind"] not in ("table", "upload") or not path.is_file():
            raise ValueError(f"{src} 不是有效的表格或表格截图")
        label = art["label"] or path.name
        if art["kind"] == "upload" and Path(label).suffix.lower() not in shared_folders.IMAGE_SUFFIXES:
            label = path.name
        return path.read_bytes(), label
    if src:
        data, name, _shown = shared_folders.read_file(
            deps.user, src, shared_folders.TABLE_SUFFIXES | shared_folders.IMAGE_SUFFIXES, folder
        )
        return data, name
    if folder:
        _shown, tables, _more = shared_folders.find_files(deps.user, folder, shared_folders.TABLE_SUFFIXES, 20)
        if len(tables) == 1:
            return tables[0][1].read_bytes(), tables[0][1].name
        if len(tables) > 1:
            raise ValueError("文件夹里有多个表格，请指定用哪个：" + "、".join(rel for rel, _ in tables))
    candidates = list(dict.fromkeys(screenshots if screenshots is not None else _uploaded_images(deps)))
    if len(candidates) == 1:
        return _table_source(deps, candidates[0])
    if len(candidates) > 1:
        raise ValueError("对话里有多张图片，请先确认哪张是表格截图或上传 Excel 表格。")
    raise ValueError("未找到表格文件，请上传 Excel/CSV 表格、表格截图或提供共享盘表格路径。")


async def _load_sheets(deps: WorkspaceDeps, source: str, folder: str = "", screenshots: list[str] | None = None):
    data, name = await asyncio.to_thread(_table_source, deps, source, folder, screenshots)
    if Path(name).suffix.lower() in shared_folders.TABLE_SUFFIXES:
        return await asyncio.to_thread(price_check.load_table, data, name), name, False
    return await price_check.load_table_image(data), name, True


def register(agent: Agent[WorkspaceDeps, object]) -> None:
    @agent.tool
    async def list_shared_folder(
        ctx: RunContext[WorkspaceDeps],
        path: str = "",
        kind: str = "all",
        min_kb: int = 0,
    ) -> dict[str, Any]:
        """只读查看管理员配置的共享文件夹内容（可按 kind='images'/'tables'/'all' 与 min_kb 过滤）。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"ls_{uuid.uuid4().hex[:10]}"
        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "list_shared_folder", "args": {"path": path}})
        started = time.monotonic()
        try:
            res = await asyncio.to_thread(
                shared_folders.list_dir,
                deps.user,
                path,
                kind=kind,
                min_bytes=max(0, int(min_kb)) * 1024,
            )
        except shared_folders.SharedFolderError as exc:
            await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "list_shared_folder", "ok": True, "result": {}, "duration_ms": int((time.monotonic() - started) * 1000)})
            return {"error": str(exc)}
        await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "list_shared_folder", "ok": True, "result": {}, "duration_ms": int((time.monotonic() - started) * 1000)})
        return res

    @agent.tool
    async def use_shared_images(
        ctx: RunContext[WorkspaceDeps],
        paths: list[str],
        show: bool = True,
    ) -> dict[str, Any]:
        """从只读共享文件夹取出图片复制到会话（show=true 展示到对话与画布，show=false 仅作参考图）。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"sh_{uuid.uuid4().hex[:10]}"
        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "use_shared_images", "args": {"show": show, "paths": [""] * len(paths[:MAX_SHARED_IMAGES])}})
        started = time.monotonic()
        images, failed = [], []
        for raw_path in paths[:MAX_SHARED_IMAGES]:
            try:
                data, name, shown = await asyncio.to_thread(
                    shared_folders.read_file, deps.user, raw_path, shared_folders.IMAGE_SUFFIXES
                )
            except shared_folders.SharedFolderError as exc:
                failed.append({"path": raw_path, "error": str(exc)})
                continue
            suffix = Path(name).suffix.lower() or ".png"
            job_id = uuid.uuid4().hex
            out = settings.output_path / "ai-images" / deps.user_id / "shared" / f"{job_id}{suffix}"
            out.parent.mkdir(parents=True, exist_ok=True)
            await asyncio.to_thread(out.write_bytes, data)
            url = f"/ai-images/{quote(deps.user_id)}/shared/{quote(out.name)}"
            meta = {"operation": "shared", "source_path": shown}
            if show:
                registered = store.register_job_artifact(
                    job_id,
                    deps.turn_id,
                    lambda a: {"call_id": call_id, "recovered": False, "artifact": receipts._public_artifact(a)},
                    session_id=deps.session_id,
                    user_id=deps.user_id,
                    url=url,
                    path=str(out),
                    label=name,
                    source_tool_call_id=call_id,
                    meta=meta,
                )
                assert registered is not None
                art, event = registered
                await deps.bus.publish_persisted_ui(event)
            else:
                art = store.create_artifact(
                    session_id=deps.session_id,
                    user_id=deps.user_id,
                    kind="shared_ref",
                    url=url,
                    path=str(out),
                    label=name,
                    source_tool_call_id=call_id,
                    meta=meta,
                )
            images.append({"id": art["id"], "url": url, "label": name})

        res = {("images" if show else "references"): images, "failed": failed}
        await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "use_shared_images", "ok": True, "result": res if show else {}, "duration_ms": int((time.monotonic() - started) * 1000)})
        return res

    @agent.tool
    async def read_table(ctx: RunContext[WorkspaceDeps], source: str = "") -> dict[str, Any]:
        """读取上传的 Excel/CSV 表格、表格截图或共享盘表格，返回工作表概览、标色标记和算术告警。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"tbl_{uuid.uuid4().hex[:10]}"
        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "read_table", "args": {"source": source}})
        started = time.monotonic()
        try:
            sheets, name, _ = await _load_sheets(deps, source)
        except (ValueError, shared_folders.SharedFolderError) as exc:
            await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "read_table", "ok": True, "result": {}, "duration_ms": int((time.monotonic() - started) * 1000)})
            return {"error": str(exc)}
        out: dict[str, Any] = {
            "file": name,
            "sheets": price_check.overview(sheets),
            "表格自身算不通的行": price_check.table_warnings(sheets),
        }
        marks = price_check.summarize_marks(sheets)
        if marks["colors"]:
            out["标记颜色"] = {
                info["label"]: {"工作表": info["sheets"], "行数": info["rows"], "标签页标色工作表": info["tab_sheets"]}
                for info in marks["by_color"].values()
            }
        await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "read_table", "ok": True, "result": {}, "duration_ms": int((time.monotonic() - started) * 1000)})
        return out

    @agent.tool
    async def check_prices(
        ctx: RunContext[WorkspaceDeps],
        folder: str = "",
        image_ids: list[str] | None = None,
        table: str = "",
        sheets: list[str] | None = None,
        colors: list[str] | None = None,
        scope: str = "",
    ) -> dict[str, Any]:
        """核对共享盘文件夹或上传图片上的商品价格、折扣和文案是否与铺品表一致，并生成问题核对卡片。"""
        deps = ctx.deps
        call_id = ctx.tool_call_id or f"chk_{uuid.uuid4().hex[:10]}"
        img_ids = [str(i).strip() for i in (image_ids or []) if str(i).strip()]
        folder = folder.strip()
        if not folder and not img_ids:
            raise ModelRetry("请提供要核对的共享文件夹路径 folder 或上传图片 image_ids。")

        await deps.bus.emit_ui("tool.started", {"call_id": call_id, "tool": "check_prices", "args": {}})
        started = time.time()
        stage = {"text": "正在读取表格", "at": 0.0}

        async def notify(text: str) -> None:
            same = text[:6] == stage["text"][:6]
            stage["text"] = text
            if same and time.time() - stage["at"] < 1.0:
                return
            stage["at"] = time.time()
            await deps.bus.emit_ui("tool.progress", {"call_id": call_id, "message": f"{text}（已用 {int(time.time() - started)} 秒）"})

        async def heartbeat() -> None:
            while True:
                await asyncio.sleep(HEARTBEAT_SECONDS)
                await deps.bus.emit_ui("tool.progress", {"call_id": call_id, "message": f"{stage['text']}（已用 {int(time.time() - started)} 秒）"})

        ticker = asyncio.create_task(heartbeat())
        try:
            await notify("正在读取表格")
            table_id = table.strip()
            screenshots = img_ids or _uploaded_images(deps)
            if folder and not table_id and len(screenshots) == 1 and not await asyncio.to_thread(_has_table, deps, folder):
                table_id = screenshots[0]
            loaded_sheets, name, from_image = await _load_sheets(deps, table_id, folder, screenshots)
            loaded_sheets = price_check.pick_sheets(loaded_sheets, [str(s) for s in (sheets or [])])

            scope_arg = scope.strip().lower()
            wanted_colors = price_check.normalize_colors(colors) if colors else set()
            if not wanted_colors and scope_arg == "marked":
                wanted_colors = {"any"}
            if not wanted_colors and scope_arg != "all":
                clarification = price_check.build_mark_clarification(loaded_sheets)
                if clarification:
                    await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "check_prices", "ok": True, "result": {}, "duration_ms": int((time.time() - started) * 1000)})
                    return {"needs_scope_confirmation": True, "suggested_question": clarification}

            all_sheets = loaded_sheets
            skipped_sheet_names: list[str] = []
            if wanted_colors:
                active_sheets, inactive_sheets = price_check.split_sheets_by_colors(loaded_sheets, wanted_colors)
                if not active_sheets:
                    return {"error": "表格里没有找到指定颜色标记区域。"}
                loaded_sheets = active_sheets
                skipped_sheet_names = [s.name for s in inactive_sheets]

            await notify("正在查找要核对的图片")
            shown, truncated = "对话里上传的图片", False
            images: list[tuple[str, Any]] = []
            dates: dict[str, str] | None = None
            total_found_files = 0
            pruned_folders: set[str] = set()
            pruned_folder_images = 0
            pruned_path_images = 0
            if folder:
                shown, files, truncated = await asyncio.to_thread(
                    shared_folders.find_files, deps.user, folder, shared_folders.IMAGE_SUFFIXES, MAX_PRICE_IMAGES
                )
                total_found_files = len(files)
                if wanted_colors and files:
                    target_groups, skipped_groups = price_check.target_and_skipped_groups(all_sheets, wanted_colors)
                    if skipped_groups:
                        top_folders = list(dict.fromkeys(rel.split("/", 1)[0] for rel, _ in files if "/" in rel))
                        if len(top_folders) >= 2:
                            await notify(f"已筛选出 {len(loaded_sheets)} 个工作表，正在排除无关子文件夹（共 {total_found_files} 张图）")
                            pruned_folders = await price_check.prune_folders(shown, top_folders, target_groups, skipped_groups)
                            if pruned_folders:
                                kept = [(rel, p) for rel, p in files if not ("/" in rel and rel.split("/", 1)[0] in pruned_folders)]
                                if kept:
                                    pruned_folder_images = len(files) - len(kept)
                                    files = kept
                        if len(files) >= 2:
                            await notify(f"正在按相对路径精筛目标分组图片（当前剩余 {len(files)} 张）")
                            pruned_paths = await price_check.prune_image_paths(
                                shown, [rel for rel, _ in files], target_groups, skipped_groups
                            )
                            if pruned_paths:
                                kept = [(rel, p) for rel, p in files if rel not in pruned_paths]
                                if kept:
                                    pruned_path_images = len(files) - len(kept)
                                    files = kept
                        pruned_total = pruned_folder_images + pruned_path_images
                        if pruned_total > 0:
                            await notify(f"已完成标色剪枝：共 {total_found_files} 张图，已排除无关目录/文件 {pruned_total} 张，准备识别 {len(files)} 张")
                images = [(rel, path.read_bytes) for rel, path in files]
                dates = {rel: time.strftime("%Y-%m-%d %H:%M", time.localtime(p.stat().st_mtime)) for rel, p in files}
            for idx, aid in enumerate(i for i in img_ids if i != table_id):
                art = store.get_artifact(aid, deps.user_id, session_id=deps.session_id)
                if not art or not Path(str(art.get("path") or "")).is_file():
                    return {"error": f"找不到图片 {aid}"}
                images.append((art["label"] or f"上传的第 {idx + 1} 张图", Path(art["path"]).read_bytes))
            if not images:
                return {"error": f"{shown} 里没有找到图片"}

            result = await price_check.run_check(
                images,
                loaded_sheets,
                notify,
                base=shown if folder else "",
                dates=dates if folder else None,
                wanted_colors=wanted_colors or None,
            )
            records = result["records"]
            problem = [r for r in records if r["status"] != "一致"]
            groups = price_check.coverage(
                loaded_sheets,
                result,
                whole_sheets=bool(sheets) or bool(wanted_colors),
                wanted_colors=wanted_colors or None,
            )

            # Generate visual check cards for problem images
            card_images = []
            by_img_records: dict[str, list[dict]] = {}
            for r in problem:
                by_img_records.setdefault(r["item"]["_image"], []).append(r)
            img_map = dict(images)
            if by_img_records and price_cards.font_path():
                for rel in list(by_img_records.keys())[:20]:
                    mine = [r for r in records if r["item"]["_image"] == rel]
                    hit_groups = {(r["row"]["sheet"], tuple(r["row"]["group"])) for r in mine}
                    missing = [
                        f"{row['sku']} {row['name']}".strip()
                        for row in result.get("uncovered", [])
                        if (row["sheet"], tuple(row["group"])) in hit_groups
                    ]
                    try:
                        raw = await asyncio.to_thread(img_map[rel])
                        card_bytes = await asyncio.to_thread(
                            price_cards.render_card,
                            raw,
                            f"{shown}/{rel}",
                            price_cards.issues_for(mine),
                            missing,
                        )
                        job_id = uuid.uuid4().hex
                        out = settings.output_path / "ai-images" / deps.user_id / "price-cards" / f"{job_id}.png"
                        out.parent.mkdir(parents=True, exist_ok=True)
                        await asyncio.to_thread(out.write_bytes, card_bytes)
                        url = f"/ai-images/{quote(deps.user_id)}/price-cards/{quote(out.name)}"
                        label = f"核对：{Path(rel).name}"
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
                            meta={"operation": "price_card", "image": rel},
                        )
                        if registered:
                            art, event = registered
                            await deps.bus.publish_persisted_ui(event)
                            card_images.append({"id": art["id"], "url": url, "label": label})
                    except Exception:
                        continue

            pruned_total = pruned_folder_images + pruned_path_images
            notes: list[str] = []
            if wanted_colors:
                color_desc = "所有标记色" if "any" in wanted_colors else f"{price_check.format_color_names(wanted_colors)}标记"
                skip_parts: list[str] = []
                if skipped_sheet_names:
                    skip_parts.append(
                        f"跳过了 {len(skipped_sheet_names)} 个无标记工作表（{'、'.join(skipped_sheet_names[:5])}{'等' if len(skipped_sheet_names) > 5 else ''}）"
                    )
                if pruned_folders:
                    skip_parts.append(f"排除了 {len(pruned_folders)} 个无关子文件夹（跳过 {pruned_folder_images} 张图）")
                if pruned_path_images:
                    skip_parts.append(f"按相对路径进一步排除了 {pruned_path_images} 张无关分组/辅助图")
                notes.append(
                    f"本次仅核对表格中的{color_desc}区域（单格标色只核对标色字段）"
                    + (f"；{'，'.join(skip_parts)}" if skip_parts else "")
                )

            summary = {
                "文件夹": shown,
                "表格": name,
                "核对工作表": [s.name for s in loaded_sheets],
                "文件夹总图片数": total_found_files if folder else result["image_count"],
                "剪枝跳过图片数": pruned_total,
                "扫描图片数": result["image_count"],
                "跳过无标记工作表": skipped_sheet_names,
                "排除无关子文件夹": sorted(pruned_folders),
                "完成比对商品数": len(records),
                "发现差异数": len(problem),
                "未识别图片": result["failed"][:10],
                "未分组图片": result.get("unassigned", [])[:10],
                "分组覆盖": groups[:30],
                "说明": notes,
                "问题明细": [
                    {
                        "图片": rel,
                        "问题": [
                            {
                                "位置": r["item"]["_pos"],
                                "结论": r["status"],
                                "货号": r["row"]["sku"],
                                "商品": r["row"]["name"],
                                "差异": r["diffs"],
                            }
                            for r in recs
                        ],
                    }
                    for rel, recs in by_img_records.items()
                ],
                "images": card_images,
                "truncated": truncated,
                "from_image": from_image,
            }
            await deps.bus.emit_ui(
                "tool.finished",
                {"call_id": call_id, "tool": "check_prices", "ok": True, "result": {"images": card_images}, "duration_ms": int((time.time() - started) * 1000)},
            )
            return summary
        except (ValueError, shared_folders.SharedFolderError) as exc:
            err = {"error": str(exc)}
            await deps.bus.emit_ui("tool.finished", {"call_id": call_id, "tool": "check_prices", "ok": False, "result": err, "duration_ms": int((time.time() - started) * 1000)})
            return err
        finally:
            ticker.cancel()
