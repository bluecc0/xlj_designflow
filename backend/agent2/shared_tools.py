"""共享文件夹与价格核对工具：浏览白名单共享盘、取图、读表格、核对图片上的价格和文案。

对共享文件夹只读：这里和 shared_folders 模块都只列目录、读文件，产生的文件（取出的图片副本、核对卡片）
只写到本机的输出目录，绝不写回、删除、移动或改名共享文件夹里的任何东西。
"""
from __future__ import annotations

import asyncio
import io
import re
import time
import uuid
from pathlib import Path
from urllib.parse import quote

from PIL import Image

from .. import price_cards, price_check, shared_folders
from ..config import settings
from . import store
from .engine import Tool, ToolContext
from .tools import _artifact_event

MAX_SHARED_IMAGES = 12
MAX_PRICE_IMAGES = 600
WEB_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}
MAX_REPORTED = 30
MAX_CARDS = 20
HEARTBEAT_SECONDS = 5
# 只是一个路径或文件名（没有任何要求）：smb://…、\\\\host\\…、Z:\\…、/Volumes/…、xxx.xlsx
_PATH_ONLY = re.compile(r"(?:smb:|file:|[A-Za-z]:|[\\\\/]{1,2})\S*|\S+\.(?:xlsx|xlsm|csv)", re.I)


async def _load_sheets(ctx: ToolContext, source: str, folder: str = "",
                       screenshots: list[str] | None = None) -> tuple[list, str, bool]:
    """读出表格，返回 (工作表, 文件名, 是否来自截图)。Excel/CSV 直接解析，表格截图用看图模型读。"""
    data, name = await asyncio.to_thread(_table_source, ctx, source, folder, screenshots)
    if Path(name).suffix.lower() in shared_folders.TABLE_SUFFIXES:
        return await asyncio.to_thread(price_check.load_table, data, name), name, False
    return await price_check.load_table_image(data), name, True


def _has_table(ctx: ToolContext, folder: str) -> bool:
    """对话里上传过 Excel/CSV，或文件夹里有表格。"""
    if any(a["kind"] == "table" for a in store.list_artifacts(ctx.session_id)):
        return True
    try:
        return bool(shared_folders.find_files(ctx.user, folder, shared_folders.TABLE_SUFFIXES, 1)[1])
    except shared_folders.SharedFolderError:
        return False


def _screenshot_table(ctx: ToolContext, folder: str, table_id: str, image_ids: list[str]) -> tuple[list[str], str]:
    """给了共享文件夹时，要核对的图在文件夹里，用户贴进对话的图是表格截图的候选。
    返回 (候选截图, 认定的表格截图 ID)：没指定表格、对话和文件夹里都没有 Excel/CSV、只有一张候选时，就是它。
    会扫描共享盘，调用方要放到工作线程里。"""
    screenshots = image_ids or _uploaded_images(ctx)
    if not table_id and len(screenshots) == 1 and not _has_table(ctx, folder):
        return screenshots, screenshots[0]
    return screenshots, ""


def _uploaded_images(ctx: ToolContext) -> list[str]:
    """用户这一轮及之前上传到对话里的图片 ID（最近的在前）。"""
    return [a["id"] for a in store.list_artifacts(ctx.session_id) if a["kind"] == "upload"]


def _table_source(ctx: ToolContext, source: str, folder: str = "",
                  screenshots: list[str] | None = None) -> tuple[bytes, str]:
    """表格来源：对话里上传的表格或表格截图的 ID，或共享文件夹里的路径；
    没指定时自动找：先找对话里上传的表格，再找文件夹里的表格，都没有时把用户上传的那张图当作表格截图。
    screenshots：可能是表格截图的图片 ID（没给就用对话里用户上传的图片）。"""
    source = str(source or "").strip()
    artifact = store.get_artifact(source, ctx.user["id"]) if source.startswith("img_") else None
    if not source:
        uploaded = next((a for a in store.list_artifacts(ctx.session_id) if a["kind"] == "table"), None)
        artifact = store.get_artifact(uploaded["id"], ctx.user["id"]) if uploaded else None
    if artifact:
        path = Path(artifact["path"])
        if artifact["kind"] not in ("table", "upload") or not path.is_file():
            raise ValueError(f"{source} 不是表格，也不是用户上传的表格截图")
        # 用户上传的图片当作表格截图。显示用户上传时的文件名；后缀要是图片后缀，后面才会按截图去读
        label = artifact["label"] or path.name
        if artifact["kind"] == "upload" and Path(label).suffix.lower() not in shared_folders.IMAGE_SUFFIXES:
            label = path.name
        return path.read_bytes(), label
    if source:
        data, name, _shown = shared_folders.read_file(
            ctx.user, source, shared_folders.TABLE_SUFFIXES | shared_folders.IMAGE_SUFFIXES, folder)
        return data, name
    if folder:
        _shown, tables, _more = shared_folders.find_files(ctx.user, folder, shared_folders.TABLE_SUFFIXES, 20)
        if len(tables) == 1:
            return tables[0][1].read_bytes(), tables[0][1].name
        if len(tables) > 1:
            raise ValueError("文件夹里有多个表格，请指定用哪个：" + "、".join(rel for rel, _p in tables))
    # 没有 Excel/CSV：用户贴的那张图就是表格截图（只有一张时直接用，多张时问是哪张）
    candidates = list(dict.fromkeys(screenshots if screenshots is not None else _uploaded_images(ctx)))
    if len(candidates) == 1:
        return _table_source(ctx, candidates[0])
    if len(candidates) > 1:
        raise ValueError("没有 Excel/CSV 表格，用户上传了几张图：" + "、".join(candidates)
                         + "。问用户哪张是表格截图，把它的 ID 填进 table")
    raise ValueError("没有找到表格：请上传表格（Excel、CSV 或表格截图），或者给出表格在共享文件夹里的路径")


async def list_shared_folder(ctx: ToolContext, args: dict) -> dict:
    path = str(args.get("path") or "")
    if args.get("larger_than_mb") not in (None, ""):
        return await asyncio.to_thread(shared_folders.large_images, ctx.user, path, float(args["larger_than_mb"]))
    return await asyncio.to_thread(shared_folders.list_folder, ctx.user, path, args.get("recursive") is not False)


def _as_web_image(data: bytes, name: str) -> tuple[bytes, str]:
    """tif、bmp、gif 等浏览器和生图接口不一定认的格式转成 PNG。"""
    suffix = Path(name).suffix.lower()
    if suffix in WEB_SUFFIXES:
        return data, suffix
    with Image.open(io.BytesIO(data)) as im:
        im.seek(0)
        buf = io.BytesIO()
        im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB").save(buf, format="PNG")
        return buf.getvalue(), ".png"


async def use_shared_images(ctx: ToolContext, args: dict) -> dict:
    show = args.get("show") is not False
    images, failed = [], []
    for raw in [str(p) for p in (args.get("paths") or [])][:MAX_SHARED_IMAGES]:
        try:
            data, name, shown = await asyncio.to_thread(shared_folders.read_file, ctx.user, raw,
                                                        shared_folders.IMAGE_SUFFIXES, str(args.get("folder") or ""))
            data, suffix = await asyncio.to_thread(_as_web_image, data, name)
        except (shared_folders.SharedFolderError, OSError) as exc:
            failed.append({"path": raw, "error": str(exc)})
            continue
        # 复制一份到本机输出目录：对话卡片能预览下载，后续抠图、生图参考也能直接用
        job_id = uuid.uuid4().hex
        out = settings.output_path / "ai-images" / ctx.user["id"] / "shared" / f"{job_id}{suffix}"
        out.parent.mkdir(parents=True, exist_ok=True)
        await asyncio.to_thread(out.write_bytes, data)
        url = f"/ai-images/{quote(ctx.user['id'])}/shared/{quote(out.name)}"
        meta = {"operation": "shared", "source": shown}
        if show:
            artifact, event = store.register_job_artifact(
                job_id, ctx.turn_id, _artifact_event, session_id=ctx.session_id, user_id=ctx.user["id"],
                url=url, path=str(out), label=name, source_tool_call_id=ctx.call_id, meta=meta)
            if ctx.publish:
                await ctx.publish(event)
        else:
            artifact = store.create_artifact(session_id=ctx.session_id, user_id=ctx.user["id"], kind="shared_ref",
                                             url=url, path=str(out), label=name, source_tool_call_id=ctx.call_id,
                                             meta=meta)
        images.append({"id": artifact["id"], "url": url, "label": name})
    # 不展示时结果不用 images 字段：前端只把 images 放进画布
    return {("images" if show else "references"): images, "failed": failed}


async def read_table(ctx: ToolContext, args: dict) -> dict:
    sheets, name, _from_image = await _load_sheets(ctx, args.get("source"))
    out = {"file": name, "sheets": price_check.overview(sheets), "表格自身算不通的行": price_check.table_warnings(sheets)}
    marks = price_check.summarize_marks(sheets)
    if marks["colors"]:
        out["标记颜色"] = {info["label"]: {"工作表": info["sheets"], "行数": info["rows"], "标签页标色工作表": info["tab_sheets"]}
                        for info in marks["by_color"].values()}
    return out


async def check_prices(ctx: ToolContext, args: dict) -> dict:
    folder = str(args.get("folder") or "").strip()
    image_ids = [str(i) for i in (args.get("image_ids") or []) if str(i).strip()]
    if not folder and not image_ids:
        return {"error": "需要要核对的图片：共享文件夹路径（folder），或用户上传到对话里的图片 ID（image_ids）"}
    # 用户只发来路径或表格、还没说要核对时模型容易抢跑：必须带上用户提出核对的原话
    request = str(args.get("request") or "").strip()
    if not request or _PATH_ONLY.fullmatch(request):
        return {"error": "用户还没有提出核对要求，先不要核对。回复一句已收到，问他要做什么（例如核对价格和文案）"}
    # 实时进度：每个阶段说一句，等待期间每隔几秒带上已用时间，让用户知道还在跑
    started = time.time()
    stage = {"text": "正在读取表格"}

    async def notify(text: str):
        same_stage = text[:6] == stage["text"][:6]
        stage["text"] = text
        if same_stage and time.time() - stage.get("at", 0) < 1:  # 同一阶段最多每秒推一次，图片多时不刷屏
            return
        stage["at"] = time.time()
        await ctx.emit("tool.progress", {"call_id": ctx.call_id, "message": f"{text}（已用 {int(time.time() - started)} 秒）"})

    async def heartbeat():
        while True:
            await asyncio.sleep(HEARTBEAT_SECONDS)
            await ctx.emit("tool.progress", {"call_id": ctx.call_id,
                                             "message": f"{stage['text']}（已用 {int(time.time() - started)} 秒）"})

    ticker = asyncio.ensure_future(heartbeat())
    try:
        return await _run_price_check(ctx, args, folder, image_ids, notify)
    finally:
        ticker.cancel()


def _modified_dates(files: list[tuple[str, Path]]) -> dict[str, str]:
    """图片的修改时间：同一张图在几个版本文件夹里都有时，模型据此判断哪份是正式版。"""
    out = {}
    for rel, path in files:
        try:
            out[rel] = time.strftime("%Y-%m-%d %H:%M", time.localtime(path.stat().st_mtime))
        except OSError:
            continue
    return out


async def _run_price_check(ctx: ToolContext, args: dict, folder: str, image_ids: list[str], notify) -> dict:
    await notify("正在读取表格")
    table_id = str(args.get("table") or "").strip()
    screenshots = None
    if folder:
        # 探测要扫共享盘（可能慢、可能卡住），放到工作线程，不阻塞其他请求
        screenshots, guessed = await asyncio.to_thread(_screenshot_table, ctx, folder, table_id, image_ids)
        table_id = table_id or guessed
    sheets, name, from_image = await _load_sheets(ctx, table_id, folder, screenshots)
    sheets = price_check.pick_sheets(sheets, [str(s) for s in (args.get("sheets") or [])])

    raw_colors = args.get("colors")
    scope_arg = str(args.get("scope") or "").strip().lower()
    raw_list = [raw_colors] if isinstance(raw_colors, str) else list(raw_colors or [])
    if not scope_arg and raw_list and all(str(x or "").strip().lower() in ("all", "全部", "全量") for x in raw_list):
        scope_arg = "all"
        raw_colors = None
    wanted_colors = price_check.normalize_colors(raw_colors) if raw_colors else set()
    if not wanted_colors and scope_arg == "marked":
        wanted_colors = {"any"}
    if wanted_colors and Path(name).suffix.lower() == ".csv":
        return {"error": "CSV 表格不包含颜色标记信息，请上传 Excel 文件（.xlsx）或表格截图，或改为全量核对"}
    if not wanted_colors and scope_arg != "all":
        clarification = price_check.build_mark_clarification(sheets)
        if clarification:
            marks = price_check.summarize_marks(sheets)
            return {
                "error": "表格中检测到颜色标记，需先向用户确认核对范围",
                "hidden": True,
                "needs_confirmation": True,
                "clarification": clarification,
                "检测到的标记": {info["label"]: {"工作表": info["sheets"], "行数": info["rows"]}
                             for info in marks["by_color"].values()},
            }

    all_sheets = sheets
    skipped_sheet_names: list[str] = []
    if wanted_colors:
        active_sheets, inactive_sheets = price_check.split_sheets_by_colors(sheets, wanted_colors)
        if not active_sheets:
            marks = price_check.summarize_marks(sheets)
            found_desc = "、".join(info["label"] for info in marks["by_color"].values()) if marks["colors"] else "无任何颜色标记"
            want_desc = "标记" if "any" in wanted_colors else price_check.format_color_names(wanted_colors)
            return {"error": f"表格里没有找到{want_desc}区域（当前检测到：{found_desc}）"}
        sheets = active_sheets
        skipped_sheet_names = [s.name for s in inactive_sheets]

    await notify("正在查找文件夹里的图片")
    shown, truncated = "对话里上传的图片", False
    images: list[tuple[str, object]] = []
    dates: dict[str, str] | None = None
    total_found_files = 0
    pruned_folders: set[str] = set()
    pruned_image_count = 0
    pruned_path_count = 0
    if folder:
        shown, files, truncated = await asyncio.to_thread(
            shared_folders.find_files, ctx.user, folder, shared_folders.IMAGE_SUFFIXES, MAX_PRICE_IMAGES)
        total_found_files = len(files)
        if wanted_colors and files:
            target_groups, skipped_groups = price_check.target_and_skipped_groups(all_sheets, wanted_colors)
            if skipped_groups:
                top_folders = list(dict.fromkeys(rel.split("/", 1)[0] for rel, _p in files if "/" in rel))
                if len(top_folders) >= 2:
                    await notify(f"已按标记颜色筛选出 {len(sheets)} 个工作表，正在排除无关文件夹（共 {total_found_files} 张图）")
                    pruned_folders = await price_check.prune_folders(shown, top_folders, target_groups, skipped_groups)
                    if pruned_folders:
                        kept_files = [(rel, p) for rel, p in files
                                      if not ("/" in rel and rel.split("/", 1)[0] in pruned_folders)]
                        if kept_files:
                            pruned_image_count = len(files) - len(kept_files)
                            files = kept_files
                if len(files) >= 2:
                    await notify(f"正在按相对路径精筛目标分组图片（当前剩余 {len(files)} 张）")
                    pruned_paths = await price_check.prune_image_paths(
                        shown, [rel for rel, _p in files], target_groups, skipped_groups
                    )
                    if pruned_paths:
                        kept_files = [(rel, p) for rel, p in files if rel not in pruned_paths]
                        if kept_files:
                            pruned_path_count = len(files) - len(kept_files)
                            files = kept_files
                pruned_total = pruned_image_count + pruned_path_count
                if pruned_total > 0:
                    await notify(f"已完成标色剪枝：共 {total_found_files} 张图，已排除无关目录/文件 {pruned_total} 张，准备识别 {len(files)} 张")
        images = [(rel, path.read_bytes) for rel, path in files]
        dates = await asyncio.to_thread(_modified_dates, files)
    for number, image_id in enumerate(i for i in image_ids if i != table_id):  # 表格截图本身不算要核对的图
        artifact = store.get_artifact(image_id, ctx.user["id"])
        if not artifact or not Path(artifact["path"]).is_file():
            return {"error": f"找不到图片 {image_id}，请使用对话里出现过的图片 ID"}
        images.append((artifact["label"] or f"上传的第 {number + 1} 张图", Path(artifact["path"]).read_bytes))
    if not images:
        return {"error": f"{shown} 里没有找到图片"}

    result = await price_check.run_check(images, sheets, notify, base=shown if folder else "",
                                         dates=dates if folder else None,
                                         wanted_colors=wanted_colors or None)
    records = result["records"]
    problem = [r for r in records if r["status"] != "一致"]
    groups = price_check.coverage(sheets, result, whole_sheets=bool(args.get("sheets")) or bool(wanted_colors),
                                  wanted_colors=wanted_colors or None)
    cards, card_note = await _make_cards(ctx, records, result["uncovered"], dict(images), shown, notify)

    # 按"哪张图有什么问题"归类，同一张图的问题放在一起，并带上它的核对卡片
    by_image: dict[str, list[dict]] = {}
    for r in sorted(problem, key=lambda r: (price_check.STATUSES.index(r["status"]), r["item"]["_image"], r["item"]["_pos"])):
        by_image.setdefault(r["item"]["_image"], []).append(r)
    problem_images = [{
        "图片": rel, "核对卡片": cards.get(rel, {}).get("id", ""),
        "问题": [{"图上第几个": r["item"]["_pos"], "结论": r["status"], "货号": r["row"]["sku"], "商品": r["row"]["name"],
                  "表格位置": " / ".join([r["row"]["sheet"], *r["row"]["group"]]),
                  "对应依据": r["item"].get("_basis", ""),
                  "差异": [{"类型": d["kind"], "项目": d["label"], "表格": d["table"], "图上": d["image"] or "没读出来"}
                           for d in r["diffs"]]} for r in items],
    } for rel, items in by_image.items()]

    pruned_total = pruned_image_count + pruned_path_count
    notes = [card_note] if card_note else []
    if wanted_colors:
        color_desc = "所有标记色" if "any" in wanted_colors else f"{price_check.format_color_names(wanted_colors)}标记"
        skip_parts = []
        if skipped_sheet_names:
            skip_parts.append(f"跳过了 {len(skipped_sheet_names)} 个无标记工作表（{'、'.join(skipped_sheet_names[:5])}{'等' if len(skipped_sheet_names) > 5 else ''}）")
        if pruned_folders:
            skip_parts.append(f"排除了 {len(pruned_folders)} 个无关子文件夹（共跳过 {pruned_image_count} 张图）")
        if pruned_path_count:
            skip_parts.append(f"按相对路径进一步排除了 {pruned_path_count} 张无关分组/辅助图")
        notes.append(f"本次仅核对表格中的{color_desc}区域（单格标色只核对标色字段）" + (f"；{'，'.join(skip_parts)}" if skip_parts else ""))
    if truncated:
        notes.append(f"图片超过 {MAX_PRICE_IMAGES} 张，只核对了前 {MAX_PRICE_IMAGES} 张，其余请缩小到子文件夹再核对")
    if from_image:
        notes.append("表格是从截图识别出来的，截图里的数字本身可能读错；有疑问的以原始 Excel 为准")
    if result["failed"]:
        notes.append(f"{len(result['failed'])} 张图识别失败，没有核对：" + "；".join(result["failed"][:5]))
    unassigned = result.get("unassigned", [])
    if unassigned:  # 模型服务异常或回答无效：这些图没有核对，不能当成和表格无关
        notes.append(f"{len(unassigned)} 张图没能判断对应表格哪一组（模型服务异常或回答无效），这些图没有核对，"
                     "不代表它们和表格无关，可以稍后重试：" + "；".join(unassigned[:5]) + ("等" if len(unassigned) > 5 else ""))
    if not groups and not unassigned:
        table_groups = list(dict.fromkeys(price_check.group_name(r) for s in sheets for r in s.rows if r["values"]))
        notes.append("文件夹里没有一张图能对应到表格里的分组，可能表格和文件夹不是同一个活动或模块（发错了表格或路径）。"
                     "表格里的分组有：" + "、".join(table_groups[:10]) + ("等" if len(table_groups) > 10 else ""))
    without = [] if (args.get("sheets") or wanted_colors) else price_check.groups_without_images(sheets, result)
    scope_desc = ("全部" if not wanted_colors
                  else ("仅标记区域（任意颜色）" if "any" in wanted_colors
                        else f"仅{price_check.format_color_names(wanted_colors)}标记区域"))
    overview_data = {
        "文件夹": shown, "表格": name, "核对的工作表": [s.name for s in sheets],
        "核对范围": scope_desc,
        "文件夹里的图片数": result["image_count"],
        "其中没有商品的图片数（标题、背景、按钮等，不用核对）": len(result["no_product_images"]) + result["skipped_small"],
        "识别失败的图片数": len(result["failed"]),
        "判断对应分组失败、没有核对的图片数": len(unassigned),
        "对应到表格并完成核对的商品数": len(records),
        "核对结果": {"一致": sum(r["status"] == "一致" for r in records), "价格不一致": sum(r["status"] == "不一致" for r in records),
                     "文案待确认": sum(r["status"] == "文案待确认" for r in records),
                     "图上数字没读出来": sum(r["status"] == "未识别" for r in records)},
    }
    if folder and pruned_total > 0:
        overview_data["文件夹总图片数"] = total_found_files
        overview_data["剪枝跳过图片数"] = pruned_total
    return {
        "概况": overview_data,
        # checked / counts 给前端卡片摘要用
        "checked": len(records), "counts": {s: sum(r["status"] == s for r in records) for s in price_check.STATUSES},
        # 以表格为准，按分组交代：哪些核对无误、哪些有问题、哪些没核对（附原因）。回复要按这个说清楚每一组查没查
        "结论": price_check.coverage_summary(groups) + (
            f"；另有 {len(unassigned)} 张图判断对应分组失败（模型服务异常或回答无效），没有核对，结果不完整" if unassigned else ""),
        "回复要求": "以表格为准，按分组说清楚每一组查没查：先给结论；再列核对无误的组；有问题的组逐条说表格是什么、图上是什么；"
                    "没有核对或部分没核对的组说明原因和哪些商品没核对到。不要只说商品数。"
                    "结论是「文案待确认」的（图上文字和表格只差几个字，可能是识别把小字读错了）要和价格不一致分开列，"
                    "请用户看核对卡片确认，不要说成确定的错误。",
        "各分组核对情况": groups[:MAX_REPORTED * 2],
        # 同一工作表里这次没有任何图对应到的分组：不算进结论，提一句即可（用户可能只给了一个子文件夹）
        "这次文件夹里没有对应图片的分组": without[:15],
        "有问题的图片": problem_images[:MAX_REPORTED],
        "表格自身算不通的行": price_check.table_warnings(sheets)[:15],
        "说明": notes,
        "images": list(cards.values()),
    }


async def _make_cards(ctx: ToolContext, records: list[dict], uncovered: list[dict], loaders: dict, shown: str,
                      notify) -> tuple[dict, str]:
    """每张有问题的图生成一张核对卡片（原图 + 表格内容对照），发到对话和画布。返回 ({图片: 卡片}, 说明)。
    卡片上列出这张图上的每个商品：有问题的逐项对照，核对无误的各一行；再列出这一组表格里没在图上找到的商品。"""
    problem_images = list(dict.fromkeys(
        r["item"]["_image"] for r in sorted(records, key=lambda r: price_check.STATUSES.index(r["status"]))
        if r["status"] != "一致"))  # 价格不一致的排前面
    if not problem_images:
        return {}, ""
    if not price_cards.font_path():
        return {}, "服务器上没有找到中文字体，没有生成核对卡片（可以用环境变量 PRICE_CARD_FONT 指定字体文件）"
    await notify(f"正在生成 {min(len(problem_images), MAX_CARDS)} 张核对卡片")
    cards: dict[str, dict] = {}
    for position, rel in enumerate(problem_images[:MAX_CARDS]):
        mine = [r for r in records if r["item"]["_image"] == rel]
        groups = {(r["row"]["sheet"], tuple(r["row"]["group"])) for r in mine}
        missing = [f"{row['sku']} {row['name']}".strip() for row in uncovered
                   if (row["sheet"], tuple(row["group"])) in groups]
        try:
            data = await asyncio.to_thread(loaders[rel])
            png = await asyncio.to_thread(price_cards.render_card, data, f"{shown}/{rel}",
                                          price_cards.issues_for(mine), missing)
        except Exception:
            continue  # 个别图画不出来不影响其它
        job_id = uuid.uuid4().hex
        out = settings.output_path / "ai-images" / ctx.user["id"] / "price-check" / f"{job_id}.png"
        out.parent.mkdir(parents=True, exist_ok=True)
        await asyncio.to_thread(out.write_bytes, png)
        url = f"/ai-images/{quote(ctx.user['id'])}/price-check/{quote(out.name)}"
        label = "核对 · " + Path(rel).name
        artifact, event = store.register_job_artifact(
            job_id, ctx.turn_id, _artifact_event, session_id=ctx.session_id, user_id=ctx.user["id"],
            url=url, path=str(out), label=label, position=position, source_tool_call_id=ctx.call_id,
            meta={"operation": "price_check", "source": f"{shown}/{rel}"})
        if ctx.publish:
            await ctx.publish(event)
        cards[rel] = {"id": artifact["id"], "url": url, "label": label}
    note = (f"有问题的图共 {len(problem_images)} 张，只生成了前 {MAX_CARDS} 张的卡片"
            if len(problem_images) > MAX_CARDS else "")
    return cards, note


def build_shared_tools() -> list[Tool]:
    return [
        Tool("list_shared_folder",
             "只读查看共享文件夹（管理员配置的白名单共享盘）：按文件夹列出图片（带宽高）和表格，不限层级。"
             "path 直接用用户给的写法（smb://、\\\\ 开头的网络路径、带盘符的路径、共享盘名开头的路径都可以）。",
             {"type": "object", "properties": {
                 "path": {"type": "string"},
                 "recursive": {"type": "boolean", "description": "默认 true，连子文件夹一起列"},
                 "larger_than_mb": {"type": "number",
                                    "description": "只列出大于这个大小的图片（含子文件夹），从大到小，带文件大小。"
                                                   "用户问图片大小、有没有超过多少 M 时填，例如 1"}},
              "required": ["path"]},
             list_shared_folder),
        Tool("use_shared_images",
             "从共享文件夹取图片到对话里（复制一份，不改动原文件），得到图片 ID，之后可以看图、抠图、当生图参考。"
             "show 决定是否发到对话和画布：用户要看这些图时 true，只拿来当参考或用户说不要展示时 false。",
             {"type": "object", "properties": {
                 "paths": {"type": "array", "items": {"type": "string"}, "maxItems": MAX_SHARED_IMAGES},
                 "folder": {"type": "string", "description": "可选，paths 写相对路径时的基准文件夹"},
                 "show": {"type": "boolean"}},
              "required": ["paths", "show"]},
             use_shared_images),
        Tool("read_table",
             "读取表格（xlsx/csv）的概览：每个工作表要比对的价格字段，以及按模块合并单元格划分的分组。"
             "source 填对话里上传的表格 ID、表格截图的图片 ID，或共享文件夹里的表格路径；不填就用对话里最近上传的表格。",
             {"type": "object", "properties": {"source": {"type": "string"}}},
             read_table),
        Tool("check_prices",
             "核对图片上的价格和文案是否和表格一致：自动识别文件夹（含子文件夹）里每张图上的商品，"
             "按文件夹名、文件名对应到表格分组，组内按顺序对应，逐项比对到手价、立省、吊牌价、折扣、充绒量和文案。"
             "以表格为准：只报表格里的内容在图上对不上的，图上有、表格没有的信息不报。"
             "结果按图片归类；每张有问题的图会生成一张核对卡片（原图 + 表格内容对照）发到对话和画布。"
             "不需要事先知道文件夹结构、文件命名或顺序，也不需要先列目录。只在用户提出要核对时调用。"
             "图片多时要跑几分钟。",
             {"type": "object", "properties": {
                 "request": {"type": "string",
                             "description": "用户提出核对要求的原话，例如\"核对一下价格文案信息是否有误\"。"
                                            "用户只发了路径或表格、没说要核对时不要调用本工具"},
                 "folder": {"type": "string", "description": "要核对的共享文件夹路径；用户只问某一张图时，填这张图片的完整路径（不要改成它所在的文件夹）。直接用用户给的写法"},
                 "image_ids": {"type": "array", "items": {"type": "string"},
                               "description": "用户直接上传到对话里要核对的图片 ID（没有共享文件夹时用；可以和 folder 同时给）"},
                 "sheets": {"type": "array", "items": {"type": "string"},
                            "description": "只核对表格里的这几个工作表（用户点名了某个 sheet 时填，名字不用写全）；不填就核对整个表格"},
                 "colors": {"type": "array", "items": {"type": "string"},
                            "description": "只核对表格中标记了这些颜色的区域（底色、字体色、工作表标签色都算），例如 [\"yellow\"]、[\"yellow\", \"red\"] 或 [\"any\"]（所有标记色）。"
                                           "用户明确说了只看某颜色或只看标记区域时填；用户没提颜色时不要猜，留空即可（表格有标记色时工具会自动向用户确认）"},
                 "scope": {"type": "string", "enum": ["all", "marked"],
                           "description": "核对范围：用户明确要求全量核对整份表格时填 \"all\"，只核对所有标记颜色区域时填 \"marked\"；用户没说明时留空"},
                 "table": {"type": "string",
                           "description": "表格：上传的 Excel/CSV 的 ID、用户上传的表格截图的图片 ID，或共享文件夹里的表格路径；"
                                          "不填时用对话里上传的 Excel/CSV，没有就用文件夹里的表格"}},
              "required": ["request"]},
             check_prices),
    ]
