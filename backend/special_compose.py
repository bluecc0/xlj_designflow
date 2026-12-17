"""
特殊品合成引擎

处理多画板模板的合成：
1. 解析 /特殊品 指令，拆出 SKU + 各文字字段
2. 按画板的 slot 命名自动决定图片类型（image_XXX → 对应素材文件夹）
3. 文字分段：name_1 / name_2 按最后一个空格切割
4. 时间字段自动展开：time_month / time_hour / time（格式化全文）
5. 每个画板独立导出 PNG，全部完成后打包

Slot 字段映射（特殊品版）：
  slot/product_1/image_white   → White_Base/ 文件夹下的图片
  slot/product_1/image_whitex2 → whitex2 文件夹下的图片（IMAGE_TYPE_FOLDERS 配置）
  slot/product_1/image_png     → PNG/ 文件夹
  slot/product_1/name          → 完整文案（不分段）
  slot/product_1/name_1        → 文案第一段（最后空格前）
  slot/product_1/name_2        → 文案第二段（最后空格后）
  slot/product_1/time          → 格式化全时间：如 "3/28 10:00发售"
  slot/product_1/time_month    → 仅日期部分：如 "3/28"
  slot/product_1/time_hour     → 仅时间部分：如 "10:00发售"
  slot/product_1/time_hour_c   → 中文时间部分：如 "10点发售"
  slot/product_1/time_cn       → 纯中文文本时间（无后缀）：如 "8月15日 10:00"
  slot/product_1/time_4        → 日期+火爆发售：如 "9/19 火爆发售"

与主流程的隔离：
- 入口为 POST /special-compose，独立端点
- 使用同一套 PenpotClient / ProductLibrary / 信号量（避免并发写冲突）
- 不修改主 compose.py 的任何逻辑
"""
from __future__ import annotations

import datetime
import json
import re
import time
from pathlib import Path
from typing import Optional

from .config import settings
from .models import ComposeStatus, SpecialComposeJob, SpecialComposeRequest
from .penpot_client import PenpotClient, PenpotError
from .penpot_browser_refresh import refresh_penpot_workspace
from .product_library import ProductLibrary
from .job_store import save_special_job
from .compose_recovery import copy_edit_url, compose_execution, compose_error, export_special

# 复用主流程的客户端单例和串行信号量
from .compose import get_client, _compose_sem

# 加载特殊品流程配置
_FLOWS_PATH = Path(__file__).parent.parent / "special_flows.json"
_flows_config: dict = {}

def _load_flows() -> dict:
    global _flows_config
    try:
        with open(_FLOWS_PATH, "r", encoding="utf-8") as f:
            _flows_config = json.load(f).get("flows", {})
    except Exception:
        _flows_config = {}
    return _flows_config

_load_flows()


# ─── 指令解析 ─────────────────────────────────────────────────────────────────

def parse_special_command(text: str) -> Optional[dict]:
    """
    解析 /特殊品 指令，返回 { flow_name, sku, fields } 或 None。

    格式：/特殊品 SKU，文案，时间文案
    分隔符：中文逗号 ，
    """
    text = text.strip()
    for flow_name, flow in _flows_config.items():
        cmd = flow.get("slash_command", "")
        if not text.startswith(cmd):
            continue

        # 去掉指令前缀，取参数部分
        args_str = text[len(cmd):].strip()
        sep = flow.get("input_separator", "，")
        parts = [p.strip() for p in args_str.split(sep)]

        field_defs = flow.get("fields", [])
        result: dict = {"flow_name": flow_name, "sku": "", "fields": {}}

        for i, fdef in enumerate(field_defs):
            val = parts[i] if i < len(parts) else ""
            if fdef.get("is_sku"):
                result["sku"] = val
            else:
                result["fields"][fdef["key"]] = val

        return result
    return None


_IMAGE_TYPE_LABELS: dict[str, str] = {
    "white": "白底图",
    "white2x": "白底图(2x)",
    "whitex2": "白底图(2x)",
    "png": "透明底图(PNG)",
    "shadow": "带阴影图",
    "model": "模特图",
    "banner": "横版场景图(Banner)",
    "poster": "竖版场景图(Poster)",
    "poster1": "副海报(Poster1)",
}


def format_missing_image_types(missing_types: list[str]) -> str:
    """将缺失的图片槽位类型键转换为去重后的中文可读描述。"""
    labels: list[str] = []
    seen: set[str] = set()
    for raw in missing_types:
        key = (raw or "").strip().lower()
        label = _IMAGE_TYPE_LABELS.get(key) or "商品图"
        if label not in seen:
            seen.add(label)
            labels.append(label)
    return "、".join(labels) if labels else "商品图"


def build_missing_material_message(sku: str, missing_types: Optional[list[str]] = None) -> str:
    """构建用户可读的素材缺失拦截提示（避免输出空白图片）。"""
    clean_sku = (sku or "").strip()
    sku_part = f"货号「{clean_sku}」" if clean_sku else "该货号"
    if missing_types:
        missing_text = format_missing_image_types(missing_types)
        return (
            f"素材库中未找到{sku_part}所需的模板图片（缺少：{missing_text}），"
            "已停止合成，避免输出空白图。请核对货号是否正确，或补充对应素材后再试。"
        )
    return (
        f"素材库中未找到{sku_part}的商品图片，已停止合成，避免输出空白图。"
        "请先核对货号是否正确，或将商品图放入素材库后再试。"
    )


def detect_special_materials(sku: str) -> dict:
    """
    检查指定 SKU 在素材库中是否存在可用素材（场景图 Banner/Poster 及常规商品图）。
    只做 exists 路径探测，不扫描目录，响应在毫秒级。
    """
    clean_sku = (sku or "").strip()
    if not clean_sku:
        return {
            "sku": "",
            "has_scene": False,
            "banner_found": False,
            "poster_found": False,
            "poster1_found": False,
            "has_product_image": False,
            "has_any_material": False,
            "found_types": [],
            "missing_message": "",
            "recommended_flow": "special",
        }
    library = ProductLibrary(settings.product_library_path)
    banner_folder = settings.IMAGE_TYPE_FOLDERS.get("banner", "场景图/Banner")
    poster_folder = settings.IMAGE_TYPE_FOLDERS.get("poster", "场景图/Poster")

    banner_path = library.find_in_folder(clean_sku, banner_folder)
    poster_path = library.find_in_folder(clean_sku, poster_folder)
    poster1_path = library.find_in_folder(f"{clean_sku}_1", poster_folder)
    has_scene = bool(banner_path or poster_path or poster1_path)

    found_types: list[str] = []
    if banner_path:
        found_types.append("banner")
    if poster_path:
        found_types.append("poster")
    if poster1_path:
        found_types.append("poster1")

    # 检查常规商品图文件夹（去重避免重复探测 White_Basex2）及根目录兜底
    seen_folders = {banner_folder, poster_folder}
    has_product_image = False
    for key, folder in settings.IMAGE_TYPE_FOLDERS.items():
        if not folder or folder in seen_folders:
            continue
        seen_folders.add(folder)
        if library.find_in_folder(clean_sku, folder):
            has_product_image = True
            found_types.append(key)
    if not has_product_image and library.find(clean_sku):
        has_product_image = True
        found_types.append("default")

    has_any_material = bool(has_scene or has_product_image)
    return {
        "sku": clean_sku,
        "has_scene": has_scene,
        "banner_found": bool(banner_path),
        "poster_found": bool(poster_path),
        "poster1_found": bool(poster1_path),
        "has_product_image": has_product_image,
        "has_any_material": has_any_material,
        "found_types": found_types,
        "missing_message": "" if has_any_material else build_missing_material_message(clean_sku),
        "recommended_flow": "special_full" if has_scene else "special",
    }


def _split_on_last_space(text: str) -> tuple[str, str]:
    """
    按最后一个空格切割文案，返回 (前半段, 后半段)。
    支持多种空白字符：普通空格、\xa0（不间断空格）、制表符等。
    先把 2+ 个连续空白压缩为一个空格，再按最后一个空格拆分。
    """
    # 先把多种空白符统一为空格
    import re as _re
    normalized = _re.sub(r'[\s\xa0]+', ' ', text.strip())
    parts = normalized.split(' ')
    if len(parts) <= 1:
        return text, ""
    # 最后一个空格位置 = 倒数第二段末尾
    name_1 = ' '.join(parts[:-1])
    name_2 = parts[-1]
    return name_1, name_2


def expand_time_fields(raw_time: str) -> dict[str, str]:
    """
    解析时间文案，展开为多个 slot 可用的字段。

    输入示例：
      "3月28日 10点发售"   → { time_month:"3/28", time_hour:"10点发售", time:"3/28 10:00发售" }
      "3月28日10点发售"    → 同上（无空格也支持）
      "3/28 10:00发售"    → 直接识别 / 格式
      "28日 10点"         → { time_month:"28日", time_hour:"10点", time:"28日 10点" }
      "3月28日"           → { time_month:"3/28", time_hour:"", time:"3/28" }

    返回 dict 包含：time / time_month / time_hour
    所有字段均为 str，缺失时为 ""。
    """
    raw = (raw_time or "").strip()
    result = {"time": raw, "time_month": "", "time_hour": ""}

    # ── 尝试解析 "N月M日" 格式 ──────────────────────────────────────────────
    month_day_m = re.match(r"(\d{1,2})月(\d{1,2})日\s*", raw)
    slash_day_m = re.match(r"(\d{1,2})/(\d{1,2})\s*", raw)

    date_part = ""
    remainder = raw

    if month_day_m:
        m, d = month_day_m.group(1), month_day_m.group(2)
        date_part = f"{int(m):02d}/{int(d):02d}"
        remainder = raw[month_day_m.end():]
    elif slash_day_m:
        m, d = slash_day_m.group(1), slash_day_m.group(2)
        date_part = f"{int(m):02d}/{int(d):02d}"
        remainder = raw[slash_day_m.end():]
    else:
        # 无法识别日期，尝试只提取时间部分
        # 格式如 "28日 10点" → time_month=28日，提取后半段
        day_only_m = re.match(r"(\d{1,2}日)\s*", raw)
        if day_only_m:
            date_part = f"{int(day_only_m.group(1)[:-1]):02d}日"
            remainder = raw[day_only_m.end():]

    result["time_month"] = date_part

    # ── 解析时间部分：remainder 如 "10点发售" / "10:00发售" / "10点" ─────────
    hour_part = remainder.strip()

    # ── 构建 time 全字段 ──────────────────────────────────────────────────────
    # 尝试把 "N点" 转为 "N:00"，让 time 字段更标准
    hour_formatted = hour_part
    hour_num_m = re.match(r"(\d{1,2})点(.*)", hour_part)
    colon_num_m = re.match(r"(\d{1,2}):(\d{2})(.*)", hour_part)

    # time_hour_c: 中文格式，如 "10点发售"
    hour_c_formatted = ""
    if hour_num_m:
        hh = int(hour_num_m.group(1))
        suffix = hour_num_m.group(2).strip()
        hour_c_formatted = f"{hh}点{suffix or '发售'}"
        hour_formatted = f"{hh:02d}:00{suffix}"
    elif colon_num_m:
        hh = int(colon_num_m.group(1))
        suffix = colon_num_m.group(3).strip()
        hour_c_formatted = f"{hh}点{suffix or '发售'}"
    elif hour_part:
        hour_c_formatted = hour_part

    # time_hour 统一用格式化后的小时文案，例如 "10:00发售"
    result["time_hour"] = hour_formatted
    result["time_hour_c"] = hour_c_formatted

    if date_part and hour_formatted:
        result["time"] = f"{date_part} {hour_formatted}"
    elif date_part:
        result["time"] = date_part
    else:
        result["time"] = raw

    # time_c：保留中文日期格式，但把"N点"转为"N:00"
    # 例："4月29日 10点发售" → "4月29日 10:00发售"
    if month_day_m:
        cn_date = f"{int(month_day_m.group(1)):02d}月{int(month_day_m.group(2)):02d}日"
        result["time_c"] = f"{cn_date} {hour_formatted}".strip() if hour_formatted else cn_date
    elif slash_day_m:
        cn_date = f"{int(slash_day_m.group(1)):02d}月{int(slash_day_m.group(2)):02d}日"
        result["time_c"] = f"{cn_date} {hour_formatted}".strip() if hour_formatted else cn_date
    else:
        result["time_c"] = f"{date_part} {hour_formatted}".strip() if date_part or hour_formatted else raw

    # time_4：取日期部分 + " 火爆发售"
    # 例："9月19日10点发售" → "9/19 火爆发售"
    if date_part:
        result["time_4"] = f"{date_part} 火爆发售"
    elif raw:
        result["time_4"] = f"{raw} 火爆发售"
    else:
        result["time_4"] = ""

    # time_cn：纯中文文本时间，如 "8月15日 10:00" 或 "8月15日"（不带发售/首发等后缀）
    pure_clock = ""
    if hour_num_m:
        hh = int(hour_num_m.group(1))
        pure_clock = f"{hh:02d}:00"
    elif colon_num_m:
        hh = int(colon_num_m.group(1))
        mm = colon_num_m.group(2)
        pure_clock = f"{hh:02d}:{mm}"

    cn_date_pure = ""
    if month_day_m:
        cn_date_pure = cn_date
    elif slash_day_m:
        cn_date_pure = cn_date
    elif date_part:
        cn_date_pure = date_part

    if cn_date_pure and pure_clock:
        result["time_cn"] = f"{cn_date_pure} {pure_clock}"
    elif cn_date_pure:
        result["time_cn"] = cn_date_pure
    elif pure_clock:
        result["time_cn"] = pure_clock
    elif raw:
        result["time_cn"] = raw
    else:
        result["time_cn"] = ""

    return result


# ─── 合成主函数 ───────────────────────────────────────────────────────────────

@compose_execution
def run_special_compose(job: SpecialComposeJob) -> None:
    """
    同步执行特殊品合成任务，就地更新 job 状态。
    在后台线程中调用。复用主流程的信号量确保串行。
    """
    _log(job, "等待合成队列（特殊品）…")
    with _compose_sem:
        _run_inner(job)


def _run_inner(job: SpecialComposeJob) -> None:
    job.status = ComposeStatus.running
    save_special_job(job)  # 持久化初始状态
    req = job.request
    library = ProductLibrary(settings.product_library_path)

    try:
        client = get_client()
        if job.recovery.get("export_plan"):
            _log(job, "正在恢复任务，继续导出剩余画板…")
            export_special(job, client, _log)
            return

        # ── 预检：素材库完全找不到该货号任何图片时立即中止，避免复制模板和输出空白图 ──
        if (req.sku or "").strip() and not job.penpot_file_id:
            material_info = detect_special_materials(req.sku)
            if not material_info.get("has_any_material"):
                raise ValueError(
                    material_info.get("missing_message") or build_missing_material_message(req.sku)
                )
        # ── Step 0: 展开时间字段，让 time_month / time_hour / time 均可用 ────
        raw_time = req.fields.get("time", "")
        time_expanded = expand_time_fields(raw_time)
        # 合并策略：
        #   - 先用用户传入的 fields 作为基础
        #   - 再用 expand_time_fields 的结果填充（setdefault 不覆盖用户已有的值）
        #   - time_month / time_hour 总是来自展开；time 使用格式化版本，除非用户已传入
        merged_fields: dict[str, str] = dict(req.fields)
        merged_fields.setdefault("time", time_expanded["time"])       # 格式化 time，用户没传时使用
        merged_fields["time_month"] = time_expanded["time_month"]     # 始终覆盖（派生字段）
        merged_fields["time_hour"] = time_expanded["time_hour"]       # 始终覆盖（派生字段）
        merged_fields["time_hour_c"] = time_expanded["time_hour_c"]   # 始终覆盖（中文小时文案）
        merged_fields["time_c"] = time_expanded["time_c"]             # 完整中文原始时间
        merged_fields["time_cn"] = time_expanded["time_cn"]           # 纯中文文本时间（无后缀，如 8月15日 10:00）
        merged_fields["time_4"] = time_expanded["time_4"]             # 日期 + 火爆发售
        # 如果 time slot 需要的是格式化版本（如"3/28 10:00发售"），此处覆盖
        if raw_time and time_expanded["time"] != raw_time:
            # 用户传入了原始时间文案，将格式化版本存到 time，原始文案存到 time_raw
            merged_fields["time"] = time_expanded["time"]
            merged_fields.setdefault("time_raw", raw_time)
        # 展开 name → name_1 / name_2（如果用户没有单独传）
        raw_name = merged_fields.get("name", "")
        if raw_name:
            n1, n2 = _split_on_last_space(raw_name)
            merged_fields.setdefault("name_1", n1)
            merged_fields.setdefault("name_2", n2)

        # ── Step 1: 复制模板文件（一次，所有画板共享同一副本）────────────────
        copy_name = f"{req.sku}_特殊品" if req.sku else f"特殊品-{job.id[:8]}"
        if job.penpot_file_id:
            work_file_id = job.penpot_file_id
            edit_url = copy_edit_url(job, client)
            _log(job, "正在恢复任务，复用已有模板副本…")
        else:
            _log(job, f"复制模板文件 → {copy_name}")
            dup = client.duplicate_file(req.file_id, copy_name)
            work_file_id = dup.get("id") or dup.get("~:id")
            if not work_file_id:
                raise PenpotError("复制模板未返回副本编号")
            job.penpot_file_id = work_file_id
            job.penpot_page_id = req.page_id
            job.recovery["phase"] = "preparing"
            save_special_job(job)

            # 拼接编辑链接
            project_id = dup.get("projectId") or dup.get("project-id", "")
            team_id = dup.get("teamId") or dup.get("team-id", "")
            if not team_id and project_id:
                try:
                    proj = client._rpc("get-project", {"id": project_id})
                    team_id = proj.get("teamId") or proj.get("team-id", "")
                except Exception:
                    pass
            edit_url = (
                f"{settings.penpot_base_url}/#/workspace"
                f"?team-id={team_id}&file-id={work_file_id}&page-id={req.page_id}"
            )
            job.penpot_file_id = work_file_id
            job.penpot_edit_url = edit_url
            _log(job, f"副本就绪: {work_file_id[:8]}…")

        # ── Step 2: 读取副本图层结构 ──────────────────────────────────────────
        _log(job, "读取模板图层结构…")
        file_data = client.get_file(work_file_id)
        slots = client.parse_slots(file_data)
        frames = client.parse_frames(file_data)

        # frame 索引
        frame_index = {f["id"]: f for f in frames}
        # slot 按 frame_id 分组
        slot_by_frame: dict[str, list[dict]] = {}
        for s in slots:
            slot_by_frame.setdefault(s.get("frame_id", ""), []).append(s)

        # ── Step 3: 构建要写入的变更（所有画板共享同一批 changes）────────────
        all_changes: list[dict] = []
        # variant 图层按组收集：{group_part: {field_part: [(layer_id, page_id)]}}
        variant_by_group: dict[str, dict[str, list[tuple[str, str]]]] = {}
        # 哪些 frame_id 包含 variant 图层（只有这些画板需要多版本导出）
        variant_frame_ids: set[str] = set()
        image_slot_count = 0
        matched_image_count = 0
        missing_image_types: list[str] = []

        for frame_id in req.frame_ids:
            frame = frame_index.get(frame_id)
            if not frame:
                _log(job, f"警告：未找到 frame {frame_id}，跳过")
                continue

            frame_x = frame["x"]
            frame_w = frame["width"]
            frame_slots = slot_by_frame.get(frame_id, [])
            slot_index = {s["name"]: s for s in frame_slots}

            _log(job, f"处理画板: {frame['name']}（{len(frame_slots)} 个 slot）")

            for slot in frame_slots:
                slot_name: str = slot["name"]  # e.g. slot/product_1/image_white
                parts = slot_name.split("/")
                if len(parts) < 2:
                    continue

                group_part = parts[1]   # e.g. product_1 / variant_a
                field_part = parts[2] if len(parts) >= 3 else ""

                # ── variant 图层：仅做显隐切换，不写内容 ─────────────────────
                # slot/variant_X/N → 按 X 分组，按 N 区分导出版本
                # field_part 为空（如 slot/variant_a/）时跳过，避免产生多余版本
                if group_part.startswith("variant"):
                    if field_part:
                        (
                            variant_by_group
                            .setdefault(group_part, {})
                            .setdefault(field_part, [])
                            .append((slot["id"], slot["page_id"]))
                        )
                        variant_frame_ids.add(frame_id)  # 记录哪个画板含变体
                    _log(job, f"  检测到变体图层: {slot_name}")
                    continue  # 变体图层只做显隐

                if not field_part:
                    continue

                # ── 图片 slot ─────────────────────────────────────────────────
                if field_part == "image" or field_part.startswith("image_"):
                    image_slot_count += 1
                    image_type_key: Optional[str] = slot.get("image_type")  # None or "white" etc
                    folder: Optional[str] = None
                    if image_type_key:
                        folder = settings.IMAGE_TYPE_FOLDERS.get(image_type_key)
                        if not folder:
                            # 尝试大小写不敏感匹配
                            for k, v in settings.IMAGE_TYPE_FOLDERS.items():
                                if k.lower() == image_type_key.lower():
                                    folder = v
                                    break

                    img_path: Optional[str] = None
                    if folder:
                        img_path = library.find_in_folder(req.sku, folder)
                    if img_path is None:
                        img_path = library.find(req.sku)

                    if img_path:
                        matched_image_count += 1
                        _log(job, f"上传图片({image_type_key or '默认'}): {img_path} → {slot_name}")
                        media = client.upload_image(work_file_id, img_path)
                        all_changes.append(
                            client.set_image_fill(
                                layer_id=slot["id"],
                                page_id=slot["page_id"],
                                media=media,
                                keep_aspect_ratio=False,
                            )
                        )
                    else:
                        missing_image_types.append(image_type_key or "default")
                        _log(job, f"未找到图片 SKU={req.sku} type={image_type_key}，隐藏图层")
                        all_changes.append(client.hide_layer(slot["id"], slot["page_id"]))

                # ── 文字分段 slot（name_1 / name_2）──────────────────────────
                # split_field 由 penpot_client 在解析 slot 名时标记（field_part 末尾含数字后缀）
                # merged_fields 里已经预展开了 name_1/name_2，直接查即可；
                # 保留原有 split_field 逻辑作为兜底（兼容旧结构）
                elif "split_field" in slot:
                    base_field = slot["split_field"]    # "name"
                    split_idx = slot["split_index"]     # 1 or 2
                    # 优先从 merged_fields 取预展开的值（如 name_1, name_2）
                    direct_key = f"{base_field}_{split_idx}"
                    if direct_key in merged_fields:
                        text_to_write = merged_fields[direct_key]
                    else:
                        raw_text = merged_fields.get(base_field, "")
                        first_part, second_part = _split_on_last_space(raw_text)
                        text_to_write = first_part if split_idx == 1 else second_part

                    ts_style = slot.get("text_style", {})
                    if text_to_write:
                        _log(job, f"写入分段文字[{split_idx}]: 「{text_to_write}」→ {slot_name}")
                        all_changes.extend(
                            client.set_text_content(
                                layer_id=slot["id"],
                                page_id=slot["page_id"],
                                text=text_to_write,
                                frame_x=frame_x,
                                frame_w=frame_w,
                                layer_x=slot["x"],
                                layer_y=slot["y"],
                                layer_w=slot["width"],
                                font_size=ts_style.get("font_size", 14.0),
                                font_weight=ts_style.get("font_weight", "400"),
                                font_family=ts_style.get("font_family", "sourcesanspro"),
                                fill_color=ts_style.get("fill_color", "#000000"),
                                text_align=ts_style.get("text_align", "center"),
                                raw_content=slot.get("raw_content"),
                                grow_type=slot.get("grow_type", "auto-height"),
                                vertical_align=slot.get("vertical_align", "top"),
                            )
                        )
                    else:
                        _log(job, f"隐藏空分段图层: {slot_name}")
                        all_changes.append(client.hide_layer(slot["id"], slot["page_id"]))

                # ── 普通文字 slot（含 time_month / time_hour / time / name 等）──
                elif slot.get("type") == "text":
                    text_to_write = merged_fields.get(field_part, "")
                    ts_style = slot.get("text_style", {})
                    if text_to_write:
                        _log(job, f"写入文字: 「{text_to_write}」→ {slot_name} [align={ts_style.get('text_align','?')} grow={slot.get('grow_type','?')}]")
                        all_changes.extend(
                            client.set_text_content(
                                layer_id=slot["id"],
                                page_id=slot["page_id"],
                                text=text_to_write,
                                frame_x=frame_x,
                                frame_w=frame_w,
                                layer_x=slot["x"],
                                layer_y=slot["y"],
                                layer_w=slot["width"],
                                font_size=ts_style.get("font_size", 14.0),
                                font_weight=ts_style.get("font_weight", "400"),
                                font_family=ts_style.get("font_family", "sourcesanspro"),
                                fill_color=ts_style.get("fill_color", "#000000"),
                                text_align=ts_style.get("text_align", "center"),
                                raw_content=slot.get("raw_content"),
                                grow_type=slot.get("grow_type", "auto-height"),
                                vertical_align=slot.get("vertical_align", "top"),
                            )
                        )
                    else:
                        _log(job, f"隐藏空图层: {slot_name}")
                        all_changes.append(client.hide_layer(slot["id"], slot["page_id"]))

        # ── 图片槽位兜底校验：模板要求图片但一张都没匹配到时中止，避免输出空白图 ──
        if image_slot_count > 0 and matched_image_count == 0:
            raise ValueError(build_missing_material_message(req.sku, missing_image_types))
        if missing_image_types:
            _log(
                job,
                f"提示：货号「{req.sku}」缺少部分素材（{format_missing_image_types(missing_image_types)}），对应图片图层已隐藏",
            )

        # ── Step 4: 提交所有变更 ──────────────────────────────────────────────
        if all_changes:
            _log(job, f"提交 {len(all_changes)} 个变更…")
            client.update_file(work_file_id, all_changes)
            _log(job, "打开 Penpot 工作区刷新布局…")
            if not refresh_penpot_workspace(
                edit_url=edit_url, client=client, log=lambda msg: _log(job, msg),
                file_id=work_file_id, page_id=req.page_id,
                text_layer_ids=[s["id"] for s in slots if s.get("type") == "text"
                                and s.get("frame_id") in req.frame_ids],
            ):
                raise RuntimeError("Penpot 文字布局未确认保存完成，请稍后重试，未导出错位图片")
        else:
            _log(job, "无变更，直接导出")

        # ── Step 5: 导出所有画板结果图 ─────────────────────────────────────
        valid_frame_ids = [fid for fid in req.frame_ids if fid in frame_index]
        job.penpot_file_id = work_file_id
        job.penpot_page_id = req.page_id
        job.result_frame_ids = valid_frame_ids
        job.result_frame_names = [str(frame_index[fid].get("name") or "画板") for fid in valid_frame_ids]

        results_dir = settings.output_path / "results" / job.id
        results_dir.mkdir(parents=True, exist_ok=True)

        # ── 确定变体导出维度 ──────────────────────────────────────────────────
        # 多组（variant_a + variant_b）→ 按 group_part 区分；
        # 单组（只有 variant_a）且有多个 field → 按 field_part 区分
        if len(variant_by_group) > 1:
            # e.g. {variant_a: {time: [...]}, variant_b: {time: [...]}}
            # → export_versions = {variant_a: [...all ids...], variant_b: [...]}
            export_versions: dict[str, list[tuple[str, str]]] = {}
            for gp, field_map in variant_by_group.items():
                for ids in field_map.values():
                    export_versions.setdefault(gp, []).extend(ids)
        elif variant_by_group:
            # 单组，按 field_part 区分（e.g. "1", "2"）
            only_group = next(iter(variant_by_group.values()))
            export_versions = {fp: ids for fp, ids in only_group.items()}
        else:
            export_versions = {}

        has_variants = len(export_versions) >= 2
        all_variant_ids = [(lid, pid) for ids in export_versions.values() for lid, pid in ids]
        _log(job, f"变体模式: {'是' if has_variants else '否'} ({len(export_versions)} 个版本: {list(export_versions.keys())}，含变体画板: {len(variant_frame_ids)} 个)")

        export_special(job, client, _log, frame_index=frame_index,
                       export_versions=export_versions, variant_frame_ids=variant_frame_ids)

    except Exception as exc:
        compose_error(job, exc, _log)



def _log(job: SpecialComposeJob, msg: str) -> None:
    job.progress.append(msg)
