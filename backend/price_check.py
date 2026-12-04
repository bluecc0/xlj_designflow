"""价格与文案核对：读铺品表格，用看图模型读出文件夹里每张成品图上的商品信息，自动对应到表格并逐项比对，生成 Excel 报告。

不依赖文件夹结构、文件命名和排列顺序：图上没有货号，靠商品名称、文案和价格把图上的商品对应到表格里的行
（同一张图里按顺序对齐，对不上的再单独找）。模型只负责读图，对应和比较都由程序完成。
"""
from __future__ import annotations

import asyncio
import colorsys
import csv
import hashlib
import io
import json
import math
import re
import unicodedata
import xml.etree.ElementTree as ET
import zipfile
from dataclasses import dataclass, field
from difflib import SequenceMatcher

import openpyxl
from PIL import Image

from .ai_image import compress_image_to_data_url
from .model_routing import routed_chat_completion

# 表头 → 比对字段；顺序即报告里的列顺序
FIELD_LABELS = {"price": "到手价", "save": "立省", "tag_price": "吊牌价", "discount": "折扣", "fill": "充绒量"}
STATUSES = ("一致", "不一致", "文案待确认", "未识别")
COLOR_LABELS = {"yellow": "黄色", "red": "红色", "green": "绿色", "blue": "蓝色", "orange": "橙色", "purple": "紫色"}
_COLOR_ORDER = ("yellow", "red", "orange", "green", "blue", "purple")
_COLOR_ALIASES = {
    "yellow": "yellow", "黄": "yellow", "黄色": "yellow", "标黄": "yellow", "浅黄": "yellow", "明黄": "yellow", "金黄": "yellow",
    "red": "red", "红": "red", "红色": "red", "标红": "red", "红字": "red", "粉红": "red", "浅红": "red", "深红": "red", "粉": "red",
    "green": "green", "绿": "green", "绿色": "green", "标绿": "green", "浅绿": "green",
    "blue": "blue", "蓝": "blue", "蓝色": "blue", "标蓝": "blue", "浅蓝": "blue",
    "orange": "orange", "橙": "orange", "橙色": "orange", "橘": "orange", "橘色": "orange", "橘黄": "orange",
    "purple": "purple", "紫": "purple", "紫色": "purple", "标紫": "purple",
    "any": "any", "marked": "any", "标记": "any", "标色": "any", "高亮": "any", "有颜色": "any", "所有标记": "any", "全部标记": "any",
}
_SUBSTRING_ALIASES = sorted(
    ((k, v) for k, v in _COLOR_ALIASES.items() if k not in ("any", "marked")),
    key=lambda kv: len(kv[0]),
    reverse=True,
)
_SUBSTRING_ALIAS_RE = re.compile("|".join(re.escape(k) for k, _ in _SUBSTRING_ALIASES))
_YELLOW_HEXES = {"FFFF00", "FFF2CC", "FFEB9C", "FFE066", "FFD700", "FFFF99", "FFFACD", "FFE599", "F9CB9C", "FFC000"}
_RED_HEXES = {"FF0000", "C00000", "E06666", "F4CCCC", "EA9999", "FFC7CE", "FF9999", "FF6666", "D9534F", "E04040"}
_DEFAULT_THEME_PALETTE = [
    "FFFFFF", "000000", "E7E6E6", "44546A",
    "4472C4", "ED7D31", "A5A5A5", "FFC000", "5B9BD5", "70AD47",
    "0563C1", "954F72",
]
_THEME_TAGS = ("lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink")
SKU_HEADERS = {"sku", "货号", "款号", "款色号", "商品货号", "商品编码", "商品编号", "货品编码"}
NAME_HEADERS = {"商品名称", "简化标题", "名称", "品名", "商品名", "标题", "商品标题"}
COPY_HINTS = ("文案", "利益点", "卖点")
OCR_CONCURRENCY = 4
OCR_RETRIES = 2
MIN_SIDE = 120          # 任一边更小的是按钮、tab、标题条，不会有商品价格（单品小图常见 200x340，不能跳过）
UPSCALE_BELOW = 1400    # 宽度小于这个值的图放大后再识别，小字才读得准
TALL_RATIO = 2.6                  # 高宽比超过这个值的长图切段识别，否则字太小读不准
VERIFY_SIMILARITY = 0.7           # 图上文字和表格文案相似度超过这个值、又不完全相同时，再复核一次
MAX_DISPLAY_NAME = 16             # 表格名称超过这个长度的是后台长标题，图上不会原样出现，不核对文案

OCR_PROMPT = """这是一张电商页面的图片。按阅读顺序（从上到下，同一行从左到右）列出图中每一个商品，输出 JSON 数组，每项：
{"name": 商品名称原文（多行合在一起）, "texts": [这个商品格子里除价格数字外的其它文字，如卖点、标签，每条原文],
 "price": 最醒目的价格数字（到手价、闪购价等）, "price_label": 价格旁的小字标签原文,
 "save": 立省或立减的金额数字, "tag_price": 划线价或吊牌价数字（图上明确印着划线的原价、或标着"吊牌价"才填；立省金额不是吊牌价）, "discount": 折扣原文（如"4.8折"）, "fill": 含绒量、加绒等标签原文}
图上没有的字段写 null；文字和数字照图上原样写，不要改写或纠正，看不清写 null。
只列商品；标题、按钮、导航、活动规则不算。图里没有商品就输出 []。只输出 JSON。"""


class TableError(Exception):
    pass


# ── 表格 ──────────────────────────────────────────────────────────────────────

def _field_of(header: str) -> str | None:
    h = header.replace(" ", "").replace("\n", "")
    if not h:
        return None
    if any(k in h for k in ("吊牌", "划线", "原价", "市场价")):
        return "tag_price"
    if any(k in h for k in ("立省", "立减", "直降")):
        return "save"
    if "折扣" in h:
        return "discount"
    if any(k in h for k in ("充绒", "含绒", "加绒")):
        return "fill"
    if "到手" in h or (h.endswith("价") and "差价" not in h) or h == "价格":
        return "price"
    return None


_AMOUNT_FIELDS = {"price", "save", "tag_price"}
_AMOUNT_RE = re.compile(r"^[¥￥$]?\s*\d+(?:\.\d+)?\s*元?$")


def _usable(field_name: str, value: str) -> bool:
    """价格类的列只认金额；单元格里填的是路径、备注之类的内容时当作没填（表格里确实出现过把素材路径填进吊牌价的）。"""
    if not value:
        return False
    return bool(_AMOUNT_RE.match(value.replace(",", ""))) if field_name in _AMOUNT_FIELDS else True


def _cell(v) -> str:
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


# ── 标记颜色识别 ──────────────────────────────────────────────────────────────

def normalize_colors(raw) -> set[str]:
    """把用户输入/模型传来的颜色列表标准化成规范色名集合（如 {"yellow", "red"} 或 {"any"}）。"""
    if not raw:
        return set()
    items = [raw] if isinstance(raw, str) else list(raw)
    out: set[str] = set()
    for item in items:
        text = str(item or "").strip().lower()
        if not text:
            continue
        for token in re.split(r"[\s,，、+/|和与及]+", text):
            token = token.strip()
            if not token:
                continue
            if token in _COLOR_ALIASES:
                out.add(_COLOR_ALIASES[token])
                continue
            for m in _SUBSTRING_ALIAS_RE.finditer(token):
                out.add(_COLOR_ALIASES[m.group(0)])
    return {"any"} if "any" in out else out


def format_color_names(colors) -> str:
    ordered = [c for c in _COLOR_ORDER if c in colors]
    return "、".join(COLOR_LABELS[c] for c in ordered) if ordered else "标记"


def _theme_palette(wb) -> list[str]:
    """从工作簿主题 XML 解析 12 个基础主题色（Office 标准顺序）；缺失时回退默认调色盘。"""
    palette = list(_DEFAULT_THEME_PALETTE)
    raw = getattr(wb, "loaded_theme", None)
    if not raw:
        return palette
    try:
        root = ET.fromstring(raw)
        clr_scheme = next((el for el in root.iter() if el.tag.endswith("}clrScheme") or el.tag == "clrScheme"), None)
        if clr_scheme is None:
            return palette
        by_tag: dict[str, str] = {}
        for child in clr_scheme:
            local = child.tag.split("}")[-1]
            for sub in child:
                val = sub.attrib.get("lastClr") or sub.attrib.get("val")
                if val and re.fullmatch(r"[0-9A-Fa-f]{6}", val):
                    by_tag[local] = val.upper()
                    break
        for i, name in enumerate(_THEME_TAGS):
            if name in by_tag:
                palette[i] = by_tag[name]
    except Exception:
        pass
    return palette


def _apply_tint(hex_val: str, tint: float) -> str:
    """按 OOXML 规范把 tint (-1..1) 应用到 RGB 颜色。"""
    if not tint:
        return hex_val
    r, g, b = (int(hex_val[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    if tint < 0:
        l = l * (1.0 + tint)
    else:
        l = l * (1.0 - tint) + tint
    l = max(0.0, min(1.0, l))
    nr, ng, nb = colorsys.hls_to_rgb(h, l, s)
    return f"{round(nr * 255):02X}{round(ng * 255):02X}{round(nb * 255):02X}"


def _classify_hex(hex_val: str | None) -> str | None:
    if not hex_val or len(hex_val) != 6:
        return None
    hex_val = hex_val.upper()
    if hex_val in ("000000", "FFFFFF"):
        return None
    if hex_val in _YELLOW_HEXES:
        return "yellow"
    if hex_val in _RED_HEXES:
        return "red"
    try:
        r, g, b = (int(hex_val[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    except ValueError:
        return None
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    if s < 0.18 or v < 0.25:  # 黑、白、灰不算标记色
        return None
    deg = h * 360.0
    if deg < 16 or deg >= 335:
        return "red"
    if deg < 35:
        return "orange"
    if deg <= 75:
        return "yellow"
    if deg <= 165:
        return "green"
    if deg <= 255:
        return "blue"
    return "purple"


def _color_obj_hex(color, palette: list[str]) -> str | None:
    if color is None:
        return None
    ctype = getattr(color, "type", None)
    if ctype == "rgb" and getattr(color, "rgb", None):
        raw = str(color.rgb).upper()
        if raw in ("0", "00000000", "FFFFFF", "FFFFFFFF", "000000", "FF000000"):
            return None
        return raw[-6:]
    if ctype == "indexed" and getattr(color, "indexed", None) is not None:
        idx = int(color.indexed)
        if idx >= 64:  # 64/65 为系统默认前景色/背景色
            return None
        colors = getattr(openpyxl.styles.colors, "COLOR_INDEX", ())
        if 0 <= idx < len(colors):
            raw = str(colors[idx] or "").upper()
            if raw in ("00000000", "00FFFFFF", "FFFFFFFF", "000000", "FF000000"):
                return None
            return raw[-6:] if len(raw) >= 6 else None
    if ctype == "theme" and getattr(color, "theme", None) is not None:
        idx = int(color.theme)
        if 0 <= idx < len(palette):
            return _apply_tint(palette[idx], float(getattr(color, "tint", 0.0) or 0.0))
    return None


def _cell_mark_colors(cell, palette: list[str]) -> set[str]:
    """同时检测单元格底色（填充色）和字体色：只要标记了非黑白灰的颜色都算。"""
    found: set[str] = set()
    fill = getattr(cell, "fill", None)
    if fill and getattr(fill, "fill_type", None) == "solid":
        c = _classify_hex(_color_obj_hex(getattr(fill, "fgColor", None), palette))
        if c:
            found.add(c)
    if cell.value is not None and str(cell.value).strip():
        font = getattr(cell, "font", None)
        if font and getattr(font, "color", None):
            c = _classify_hex(_color_obj_hex(font.color, palette))
            if c:
                found.add(c)
    return found


def _read_tab_colors(data: bytes, palette: list[str]) -> dict[str, str]:
    """在 read_only 模式下直接从 xlsx zip 头部轻量读取每个工作表的标签页颜色（tabColor）。"""
    out: dict[str, str] = {}
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            wb_xml = ET.fromstring(zf.read("xl/workbook.xml"))
            rels_xml = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
            rid_to_target = {rel.attrib.get("Id", ""): rel.attrib.get("Target", "") for rel in rels_xml}
            for sheet_el in wb_xml.iter():
                if not (sheet_el.tag.endswith("}sheet") or sheet_el.tag == "sheet"):
                    continue
                name = sheet_el.attrib.get("name", "")
                rid = next((v for k, v in sheet_el.attrib.items() if k.endswith("}id") or k == "id"), "")
                target = rid_to_target.get(rid, "").lstrip("/")
                if not name or not target:
                    continue
                path = target if target.startswith("xl/") else f"xl/{target}"
                if path not in zf.namelist():
                    continue
                with zf.open(path) as fp:
                    head = fp.read(8192).decode("utf-8", errors="ignore")
                m = re.search(r"<(?:\w+:)?tabColor\b([^>]*)/?>", head)
                if not m:
                    continue
                attrs = dict(re.findall(r'(\w+)="([^"]+)"', m.group(1)))
                hex_val = None
                if "rgb" in attrs:
                    raw = attrs["rgb"].upper()
                    if raw not in ("0", "00000000", "FFFFFF", "FFFFFFFF", "000000", "FF000000"):
                        hex_val = raw[-6:]
                elif "theme" in attrs:
                    idx = int(attrs["theme"])
                    if 0 <= idx < len(palette):
                        hex_val = _apply_tint(palette[idx], float(attrs.get("tint", 0.0) or 0.0))
                elif "indexed" in attrs:
                    idx = int(attrs["indexed"])
                    colors = getattr(openpyxl.styles.colors, "COLOR_INDEX", ())
                    if 0 <= idx < min(64, len(colors)):
                        hex_val = str(colors[idx]).upper()[-6:]
                color = _classify_hex(hex_val)
                if color:
                    out[name] = color
    except Exception:
        pass
    return out


@dataclass
class Sheet:
    name: str
    headers: list[str]
    fields: dict[str, int]  # 比对字段 → 列号
    rows: list[dict] = field(default_factory=list)
    tab_color: str | None = None
    # 每行：{"sheet", "index", "group": [...], "order", "sku", "name", "copy": [...], "values": {field: str},
    #       "marks": {target: set[str]}, "marked_copy": {copy_text: set[str]}}

    def groups(self) -> list[dict]:
        out: list[dict] = []
        for row in self.rows:
            if not out or out[-1]["group"] != row["group"]:
                out.append({"group": row["group"], "count": 0, "first": row["name"] or row["sku"], "priced": 0})
            out[-1]["count"] += 1
            out[-1]["priced"] += 1 if row["values"].get("price") else 0
        return out


def _sheet_rows(name: str, rows: list[list], cell_colors: list[list[set[str]]] | None = None,
                tab_color: str | None = None) -> Sheet | None:
    rows = [[_cell(v) for v in r] for r in rows]

    def known(c: str) -> bool:
        return c.lower() in SKU_HEADERS or c in NAME_HEADERS or _field_of(c) is not None

    # 表头：前几行里第一个至少有两个认识的列名的行（标题行、说明行会排在它前面）
    header_idx = next((i for i, r in enumerate(rows[:10]) if sum(known(c) for c in r) >= 2), None)
    if header_idx is None:
        return None
    headers = rows[header_idx]
    sku_col = next((i for i, c in enumerate(headers) if c.lower() in SKU_HEADERS), None)
    name_col = next((i for i, c in enumerate(headers) if c in NAME_HEADERS), None)
    key_col = sku_col if sku_col is not None else name_col
    if key_col is None:
        return None
    copy_cols = [i for i, c in enumerate(headers) if any(k in c for k in COPY_HINTS) and i != name_col]
    fields: dict[str, int] = {}
    for i, h in enumerate(headers):
        f = _field_of(h)
        # 多个价格列时优先"到手价"
        if f and (f not in fields or (f == "price" and "到手" in h and "到手" not in headers[fields[f]])):
            fields[f] = i
    field_by_col = {col: f for f, col in fields.items()}
    copy_col_set = set(copy_cols)
    body = [r + [""] * (len(headers) - len(r)) for r in rows[header_idx + 1:]]
    raw_body_colors = cell_colors[header_idx + 1:] if cell_colors is not None else [None] * len(body)
    data = [r for r in body if r[key_col]]
    # 关键列左边的列是分组（合并单元格）；"序号"列大多是数字时当序号，否则也当分组（例如写着"鞋履""服饰"）
    order_col = next((i for i, c in enumerate(headers[:key_col]) if c == "序号"), None)
    if order_col is not None:
        vals = [r[order_col] for r in data if r[order_col]]
        if sum(v.isdigit() for v in vals) < len(vals) / 2:
            order_col = None
    group_cols = [i for i in range(key_col) if i != order_col]
    group_col_set = set(group_cols)
    sheet = Sheet(name=name, headers=headers, fields=fields, tab_color=tab_color)
    carried = [""] * len(group_cols)
    carried_colors: list[set[str]] = [set() for _ in group_cols]
    for r, rc in zip(body, raw_body_colors):
        row_colors = [set(c) for c in (rc or [])] + [set() for _ in range(max(0, len(headers) - len(rc or [])))]
        row_only_group_colors: set[str] = set()
        for gi, col in enumerate(group_cols):
            if r[col].startswith("="):  # WPS 单元格图片（=DISPIMG(...)）之类的公式，不算分组名
                r[col] = ""
            if r[col]:
                carried[gi] = r[col].replace("\n", " ")
                carried_colors[gi] = set(row_colors[col])
                for deeper in range(gi + 1, len(group_cols)):
                    if not r[group_cols[deeper]]:
                        carried[deeper] = ""
                        carried_colors[deeper] = set()
            elif row_colors[col]:
                # 单行整行标色时，合并分组列在当前行为空但带底色：只标记当前行，不污染同组后续未标色行
                row_only_group_colors.update(row_colors[col])
        if not r[key_col]:
            continue
        marks: dict[str, set[str]] = {}
        marked_copy: dict[str, set[str]] = {}
        group_mark = set().union(*carried_colors) if carried_colors else set()
        if group_mark:
            marks["_group"] = group_mark
        if row_only_group_colors:
            marks.setdefault("_row", set()).update(row_only_group_colors)
        for col, cols_found in enumerate(row_colors[:len(headers)]):
            if not cols_found or col in group_col_set:
                continue
            if col in field_by_col:
                f = field_by_col[col]
                if _usable(f, r[col]):
                    marks.setdefault(f, set()).update(cols_found)
            elif col in copy_col_set:
                if r[col]:
                    marks.setdefault("copy", set()).update(cols_found)
                    marked_copy.setdefault(r[col], set()).update(cols_found)
            elif col == name_col:
                marks.setdefault("name", set()).update(cols_found)
            elif col in (sku_col, order_col) or r[col]:
                # 货号、序号或其它带内容列标色，视为整行标色
                marks.setdefault("_row", set()).update(cols_found)
        row_entry = {
            "sheet": name, "index": len(sheet.rows), "group": [g for g in carried if g],
            "order": r[order_col] if order_col is not None else "",
            "sku": r[sku_col] if sku_col is not None else "",
            "name": r[name_col] if name_col is not None else "",
            "copy": [r[i] for i in copy_cols if r[i]],
            "values": {f: r[i] for f, i in fields.items() if _usable(f, r[i])},
        }
        if marks:
            row_entry["marks"] = marks
        if marked_copy:
            row_entry["marked_copy"] = marked_copy
        sheet.rows.append(row_entry)
    return sheet


SLIM_ABOVE = 5 * 1024 * 1024


def slim_xlsx(data: bytes, filename: str) -> bytes:
    """去掉 Excel 里嵌的图片（xl/media）和外部链接缓存（xl/externalLinks），只留文字和数字：
    核对用不到它们，带着的话文件动辄几十上百 MB。去掉后解析不了就原样返回。"""
    if len(data) <= SLIM_ABOVE or not filename.lower().endswith((".xlsx", ".xlsm")):
        return data
    try:
        out = io.BytesIO()
        with zipfile.ZipFile(io.BytesIO(data)) as src, zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as dst:
            for info in src.infolist():
                if not info.filename.lower().startswith(("xl/media/", "xl/externallinks/")):
                    dst.writestr(info, src.read(info.filename))
        slim = out.getvalue()
        load_table(slim, filename)
        return slim
    except Exception:
        return data


def load_table(data: bytes, filename: str) -> list[Sheet]:
    if filename.lower().endswith(".csv"):
        text = None
        for encoding in ("utf-8-sig", "gbk"):
            try:
                text = data.decode(encoding)
                break
            except UnicodeDecodeError:
                continue
        sheet = _sheet_rows("Sheet1", list(csv.reader(io.StringIO(text or data.decode("utf-8", errors="replace")))))
        sheets = [sheet] if sheet and sheet.rows else []
    else:
        try:
            # keep_links=False：不读外部链接缓存（引用了别的工作簿的表，这部分解压后能有几百 MB，读它要几分钟）
            wb = openpyxl.load_workbook(io.BytesIO(data), data_only=True, read_only=True, keep_links=False)
        except Exception as exc:
            raise TableError(f"表格打不开：{exc}") from exc
        try:
            palette = _theme_palette(wb)
            tab_colors = _read_tab_colors(data, palette)
            sheets = []
            for ws in wb.worksheets:
                if getattr(ws, "sheet_state", "visible") != "visible":
                    continue
                raw_rows: list[list] = []
                raw_colors: list[list[set[str]]] = []
                for row_cells in ws.iter_rows(values_only=False):
                    raw_rows.append([c.value for c in row_cells])
                    raw_colors.append([_cell_mark_colors(c, palette) for c in row_cells])
                sheet = _sheet_rows(ws.title, raw_rows, cell_colors=raw_colors, tab_color=tab_colors.get(ws.title))
                if sheet and sheet.rows:
                    sheets.append(sheet)
        finally:
            wb.close()
    if not sheets:
        raise TableError("表格里没有找到商品表（需要有货号/SKU 或商品名称列）")
    return sheets


TABLE_IMAGE_PROMPT = """这是一张表格的截图。把表格逐行原样抄成 JSON：{{"headers": [列名...], "rows": [[每个单元格的文字...], ...], "marks": {{}}}}
- 每一行的单元格数量和列名数量一致，空单元格写 ""；数字和文字照截图原样写，不要计算、不要补全。
- 合并单元格（跨多行的模块名等）只在它开始的那一行写值，下面的行写 ""。
- 如果数据行（不含表头）里存在明显的彩色高亮底色或彩色字体（如黄色、红色、绿色、蓝色、橙色、紫色），在 marks 里按 0 起始的数据行号记录：
  {{"行号": {{"列号或all": "yellow|red|green|blue|orange|purple"}}}}，整行标色用 "all"，单格标色写 0 起始的列号；没有任何彩色标记时 marks 写 {{}}。
{hint}只输出 JSON。"""


def _parse_image_marks(marks, row_count: int, headers: list[str]) -> list[list[set[str]]]:
    """把表格截图模型返回的 marks 转成与 rows 对齐的单元格颜色矩阵。"""
    col_count = max(1, len(headers))
    grid: list[list[set[str]]] = [[set() for _ in range(col_count)] for _ in range(row_count)]
    if not isinstance(marks, dict):
        return grid
    header_index = {_clean(h): i for i, h in enumerate(headers) if _clean(h)}
    for rk, spec in marks.items():
        try:
            r_idx = int(str(rk).strip())
        except ValueError:
            continue
        if not 0 <= r_idx < row_count:
            continue
        if isinstance(spec, str):
            cols = normalize_colors(spec) - {"any"}
            if cols:
                for c in range(col_count):
                    grid[r_idx][c].update(cols)
            continue
        if not isinstance(spec, dict):
            continue
        for ck, raw_color in spec.items():
            cols = normalize_colors(raw_color) - {"any"}
            if not cols:
                continue
            key = str(ck).strip().lower()
            if key in ("all", "row", "*", "整行"):
                for c in range(col_count):
                    grid[r_idx][c].update(cols)
                continue
            c_idx: int | None = None
            if key.isdigit():
                c_idx = int(key)
            elif _clean(ck) in header_index:
                c_idx = header_index[_clean(ck)]
            if c_idx is not None and 0 <= c_idx < col_count:
                grid[r_idx][c_idx].update(cols)
    return grid


async def load_table_image(data: bytes) -> list[Sheet]:
    """把表格截图读成表格。长截图切段读，后面的段沿用第一段的表头。"""
    parts = await asyncio.to_thread(_image_parts, data)
    if not parts:
        raise TableError("表格截图太小，看不清")
    headers: list[str] = []
    rows: list[list] = []
    body_colors: list[list[set[str]]] = []
    for part in parts:
        hint = f"- 这是长截图的后半段，可能没有表头，列的顺序是：{json.dumps(headers, ensure_ascii=False)}，headers 照这个填。\n" if headers else ""
        last: Exception | None = None
        for _ in range(OCR_RETRIES + 1):
            try:
                resp = await routed_chat_completion("vlm", {"messages": [{"role": "user", "content": [
                    {"type": "text", "text": TABLE_IMAGE_PROMPT.format(hint=hint)},
                    {"type": "image_url", "image_url": {"url": compress_image_to_data_url(part, 2000)}}]}],
                    "max_tokens": 8000, "temperature": 0}, timeout=180)
                parsed = json.loads(re.search(r"\{.*\}", resp.json()["choices"][0]["message"]["content"], re.S).group(0))
                headers = headers or [str(h) for h in parsed.get("headers") or []]
                part_rows = [r for r in parsed.get("rows") or [] if isinstance(r, list)]
                rows.extend(part_rows)
                body_colors.extend(_parse_image_marks(parsed.get("marks"), len(part_rows), headers))
                last = None
                break
            except Exception as exc:
                last = exc
        if last:
            raise TableError(f"表格截图识别失败：{last}")
    header_colors = [set() for _ in headers]
    sheet = _sheet_rows("表格截图", [headers, *rows], cell_colors=[header_colors, *body_colors])
    if not sheet or not sheet.rows:
        raise TableError("截图里没有认出商品表（需要有货号/SKU 或商品名称列）")
    for row in sheet.rows:
        row["from_image"] = True  # 截图里的文字可能读错：文案只差一两个字的不报
    return [sheet]


def _color_hit(found: set[str], wanted: set[str]) -> set[str]:
    if not found or not wanted:
        return set()
    return set(found) if "any" in wanted else (found & wanted)


def _sheet_has_explicit_marks(sheet: Sheet, wanted: set[str]) -> bool:
    """工作表内部（不含 tabColor）是否存在命中 wanted 的单元格/分组标记。"""
    for row in sheet.rows:
        marks = row.get("marks") or {}
        if any(_color_hit(cols, wanted) for cols in marks.values()):
            return True
    return False


def row_check_scope(row: dict, wanted: set[str] | None, *, sheet_tab_color: str | None = None,
                    sheet_has_cell_marks: bool = False) -> dict | None:
    """判断一行在指定颜色过滤下需要核对哪些内容。
    返回 None 表示该行不命中（跳过比对，但保留在组内占位防错位）；
    返回 {"all": bool, "fields": set[str], "check_name": bool, "copy_texts": set[str], "colors": set[str]}。"""
    if not wanted:
        return {"all": True, "fields": set(row["values"]), "check_name": True, "copy_texts": set(row["copy"]), "colors": set()}
    marks = row.get("marks") or {}
    marked_copy = row.get("marked_copy") or {}
    hit_colors: set[str] = set()
    fields: set[str] = set()
    check_name = False
    copy_texts: set[str] = set()
    whole_row = False

    for target, cols in marks.items():
        hit = _color_hit(cols, wanted)
        if not hit:
            continue
        hit_colors.update(hit)
        if target in ("_row", "_group"):
            whole_row = True
        elif target == "name":
            check_name = True
        elif target == "copy":
            for text, tcols in marked_copy.items():
                if _color_hit(tcols, wanted):
                    copy_texts.add(text)
        elif target in FIELD_LABELS:
            fields.add(target)

    if not hit_colors and sheet_tab_color and not sheet_has_cell_marks:
        tab_hit = _color_hit({sheet_tab_color}, wanted)
        if tab_hit:
            hit_colors.update(tab_hit)
            whole_row = True

    if not hit_colors:
        return None
    if whole_row:
        return {"all": True, "fields": set(row["values"]), "check_name": True,
                "copy_texts": set(row["copy"]), "colors": hit_colors}
    return {"all": False, "fields": fields, "check_name": check_name,
            "copy_texts": copy_texts, "colors": hit_colors}


def summarize_marks(sheets: list[Sheet]) -> dict:
    """汇总整份表格中出现的标记颜色（含 Sheet 标签页颜色、分组列颜色、单格底色与字体色）。"""
    stats: dict[str, dict] = {}

    def touch(color: str, sheet_name: str):
        entry = stats.setdefault(color, {"label": COLOR_LABELS.get(color, color), "sheets": [], "rows": 0, "cells": 0, "tab_sheets": []})
        if sheet_name not in entry["sheets"]:
            entry["sheets"].append(sheet_name)
        return entry

    for sheet in sheets:
        if sheet.tab_color:
            entry = touch(sheet.tab_color, sheet.name)
            if sheet.name not in entry["tab_sheets"]:
                entry["tab_sheets"].append(sheet.name)
        for row in sheet.rows:
            marks = row.get("marks") or {}
            row_colors: set[str] = set()
            for cols in marks.values():
                for c in cols:
                    entry = touch(c, sheet.name)
                    entry["cells"] += 1
                    row_colors.add(c)
            for c in row_colors:
                stats[c]["rows"] += 1
    ordered = [c for c in _COLOR_ORDER if c in stats] + [c for c in stats if c not in _COLOR_ORDER]
    return {"colors": ordered, "by_color": {c: stats[c] for c in ordered}}


def build_mark_clarification(sheets: list[Sheet]) -> dict | None:
    """当表格中存在标记颜色、且用户未说明核对范围时，生成 ask_user 确认问题和选项。"""
    summary = summarize_marks(sheets)
    colors = summary["colors"]
    if not colors:
        return None
    by_color = summary["by_color"]
    details = []
    all_sheets: list[str] = []
    for c in colors[:4]:
        info = by_color[c]
        for s in info["sheets"]:
            if s not in all_sheets:
                all_sheets.append(s)
        parts = []
        if info["tab_sheets"]:
            parts.append(f"{len(info['tab_sheets'])} 个工作表标签")
        if info["rows"]:
            parts.append(f"{info['rows']} 行")
        details.append(f"{info['label']}标记（{'、'.join(parts)}）" if parts else f"{info['label']}标记")
    sheet_hint = "、".join(f"「{s}」" for s in all_sheets[:3]) + (f"等 {len(all_sheets)} 个工作表" if len(all_sheets) > 3 else "")
    question = f"表格中检测到{'、'.join(details)}（涉及 {sheet_hint}）。请问是只核对标记区域，还是全量核对整份表格？"

    if len(colors) == 1:
        label = by_color[colors[0]]["label"]
        options = [f"只核对{label}标记区域（更快）", "全量核对整份表格"]
    elif len(colors) == 2:
        l1, l2 = by_color[colors[0]]["label"], by_color[colors[1]]["label"]
        options = [
            f"只核对所有标记区域（{l1}+{l2}，更快）",
            f"只核对{l1}标记区域",
            f"只核对{l2}标记区域",
            "全量核对整份表格",
        ]
    else:
        options = ["只核对所有标记区域（更快）"]
        if "yellow" in colors and "red" in colors:
            options.append("只核对黄色和红色标记区域")
        elif colors:
            options.append(f"只核对{by_color[colors[0]]['label']}标记区域")
        options.append("全量核对整份表格")
    return {"question": question, "options": options[:4]}


def split_sheets_by_colors(sheets: list[Sheet], wanted: set[str]) -> tuple[list[Sheet], list[Sheet]]:
    """第一层剪枝：把工作表分为「含目标标记色」和「不含目标标记色」两组。"""
    if not wanted:
        return sheets, []
    active, inactive = [], []
    for sheet in sheets:
        has_cell = _sheet_has_explicit_marks(sheet, wanted)
        has_tab = bool(sheet.tab_color and _color_hit({sheet.tab_color}, wanted))
        if has_cell or has_tab:
            active.append(sheet)
        else:
            inactive.append(sheet)
    return active, inactive


def table_warnings(sheets: list[Sheet]) -> list[str]:
    """表格自己算不通的行：吊牌价 − 立省 ≠ 到手价（表格填错，或截图读错）。"""
    out = []
    for sheet in sheets:
        for row in sheet.rows:
            tag, save, price = (_num(row["values"].get(f)) for f in ("tag_price", "save", "price"))
            if None not in (tag, save, price) and abs(tag - save - price) > 0.01:
                out.append(f"{sheet.name} {row['sku']} {row['name']}：吊牌价 {tag:g} − 立省 {save:g} = {tag - save:g}，到手价写的是 {price:g}")
    return out


def pick_sheets(sheets: list[Sheet], wanted: list[str]) -> list[Sheet]:
    """只留用户点名的工作表（名字不用写全，忽略大小写和空格）。"""
    keys = [_clean(w) for w in wanted if _clean(w)]
    if not keys:
        return sheets
    picked = [s for s in sheets if any(k in _clean(s.name) or _clean(s.name) in k for k in keys)]
    if not picked:
        raise TableError(f"表格里没有叫「{'、'.join(wanted)}」的工作表，现有：{'、'.join(s.name for s in sheets)}")
    return picked


def overview(sheets: list[Sheet]) -> list[dict]:
    """给模型看的表格概览：每页的比对字段和分组（合并单元格的模块）。"""
    return [{"sheet": s.name, "fields": {FIELD_LABELS[f]: s.headers[i] for f, i in s.fields.items()},
             "rows": len(s.rows), "groups": s.groups()} for s in sheets]


# ── 识别 ──────────────────────────────────────────────────────────────────────

def split_tall(im: Image.Image) -> list[Image.Image]:
    """长图切成几段分别识别。切口选在附近颜色最单一的一行（商品之间的留白），避免把一个商品切成两半。"""
    w, h = im.size
    if h <= w * TALL_RATIO:
        return [im]
    count = math.ceil(h / (w * 2))
    gray = im.convert("L").resize((48, h))
    pixels = gray.load()

    def spread(y: int) -> int:
        row = [pixels[x, y] for x in range(48)]
        return max(row) - min(row)

    cuts = [0]
    window = int(h / count * 0.15)
    for k in range(1, count):
        target = round(h * k / count)
        lo, hi = max(cuts[-1] + 1, target - window), min(h - 1, target + window)
        cuts.append(min(range(lo, hi + 1), key=lambda y: (spread(y), abs(y - target))))
    cuts.append(h)
    return [im.crop((0, a, w, b)) for a, b in zip(cuts, cuts[1:])]


async def _ocr_one(data: bytes) -> list[dict]:
    last: Exception | None = None
    for _ in range(OCR_RETRIES + 1):
        try:
            resp = await routed_chat_completion("vlm", {"messages": [{"role": "user", "content": [
                {"type": "text", "text": OCR_PROMPT},
                {"type": "image_url", "image_url": {"url": compress_image_to_data_url(data, 2000)}}]}],
                "max_tokens": 4000, "temperature": 0}, timeout=150)
            content = (resp.json()["choices"][0]["message"]["content"] or "")
            match = re.search(r"\[.*\]", content, re.S)
            items = json.loads(match.group(0)) if match else None
            if isinstance(items, list):
                return [i for i in items if isinstance(i, dict)]
            last = ValueError("识别结果不是列表")
        except Exception as exc:  # 线路断开、JSON 不完整等都重试
            last = exc
    raise RuntimeError(f"识别失败：{last}")


def _image_parts(data: bytes) -> list[bytes] | None:
    """识别前的预处理：太小的图返回 None；长图切段；小图放大。"""
    with Image.open(io.BytesIO(data)) as im:
        im.seek(0)
        if im.width < MIN_SIDE or im.height < MIN_SIDE:
            return None
        out = []
        for part in split_tall(im.convert("RGB")):
            if part.width < UPSCALE_BELOW:
                scale = min(3.0, UPSCALE_BELOW / part.width)
                part = part.resize((round(part.width * scale), round(part.height * scale)), Image.LANCZOS)
            buf = io.BytesIO()
            part.save(buf, format="PNG")
            out.append(buf.getvalue())
        return out


async def ocr_image(data: bytes) -> list[dict] | None:
    """返回图上的商品列表；图片太小（按钮、图标）返回 None。"""
    parts = await asyncio.to_thread(_image_parts, data)
    if parts is None:
        return None
    items: list[dict] = []
    for part in parts:
        items.extend(await _ocr_one(part))
    return items


VERIFY_PROMPT = """这张图上有一些文字。下面每一项给出两种写法，其中最多一种是图上真实的写法（差别可能只有一两个字）。
请放大仔细看图上对应的文字，逐项回答图上到底是哪一种。不要猜，也不要按常识选更通顺的那个，只看图。
{items}
输出 JSON 数组，每项 {{"i": 序号, "answer": "A" 或 "B" 或 "都不是"}}。只输出 JSON。"""


async def verify_wording(data: bytes, pairs: list[tuple[str, str]]) -> list[bool]:
    """第一遍识别出的文字和表格只差一点时，让模型在两种写法里二选一复核。返回每一项"图上写的是表格文案"是否成立。
    两种写法的先后按内容排序，不让模型看出哪个来自表格。"""
    def prepare() -> bytes:
        with Image.open(io.BytesIO(data)) as im:
            im.seek(0)
            part = im.convert("RGB")
            if part.width < UPSCALE_BELOW:
                scale = min(3.0, UPSCALE_BELOW / part.width)
                part = part.resize((round(part.width * scale), round(part.height * scale)), Image.LANCZOS)
            buf = io.BytesIO()
            part.save(buf, format="PNG")
            return buf.getvalue()

    options = [sorted([table, seen]) for table, seen in pairs]
    lines = "\n".join(f"{i}. A「{a}」 B「{b}」" for i, (a, b) in enumerate(options))
    try:
        resp = await routed_chat_completion("vlm", {"messages": [{"role": "user", "content": [
            {"type": "text", "text": VERIFY_PROMPT.format(items=lines)},
            {"type": "image_url", "image_url": {"url": compress_image_to_data_url(await asyncio.to_thread(prepare), 2000)}}]}],
            "max_tokens": 1000, "temperature": 0}, timeout=120)
        answers = json.loads(re.search(r"\[.*\]", resp.json()["choices"][0]["message"]["content"], re.S).group(0))
        picked = {int(a["i"]): str(a.get("answer") or "").strip().upper() for a in answers if isinstance(a, dict)}
    except Exception:
        return [False] * len(pairs)  # 复核失败就维持"待确认"
    return [picked.get(i) == "AB"[options[i].index(table)] for i, (table, _seen) in enumerate(pairs)]


def sanitize_item(item: dict) -> dict:
    """去掉明显读串了的数字：吊牌价不可能小于等于到手价或立省金额（常见错误是把立省的数字又填进吊牌价）。
    金额去掉货币符号（"¥559" → "559"），报出来的读数格式统一。"""
    item = {**item, **{f: re.sub(r"^[¥￥\s]+|[元\s]+$", "", item[f]) for f in ("price", "save", "tag_price")
                       if isinstance(item.get(f), str)}}
    tag, price, save = _num(item.get("tag_price")), _num(item.get("price")), _num(item.get("save"))
    if tag is not None and ((price is not None and tag <= price) or (save is not None and tag <= save)):
        item = dict(item, tag_price=None)
    return item


# ── 对应 ──────────────────────────────────────────────────────────────────────

def _clean(text) -> str:
    return re.sub(r"[^0-9a-z一-鿿]+", "", unicodedata.normalize("NFKC", str(text or "")).lower())


def _num(v) -> float | None:
    m = re.search(r"\d+(?:\.\d+)?", str(v)) if v not in (None, "") else None
    return float(m.group(0)) if m else None


def _item_text(item: dict) -> str:
    texts = item.get("texts") if isinstance(item.get("texts"), list) else []
    return _clean(" ".join(str(t) for t in [item.get("name"), *texts, item.get("fill"), item.get("price_label")] if t))


# ── 比对 ──────────────────────────────────────────────────────────────────────

def _same(table_value: str, image_value) -> bool:
    t = _num(table_value)
    if t is None:  # 例如充绒量写"加绒"：图上的标签里包含这几个字就算一致
        return bool(image_value) and _clean(table_value) in _clean(image_value)
    return t == _num(image_value)


def _closest_piece(item: dict, text: str) -> tuple[str, float]:
    """图上这个商品的文字里和表格文案最像的一条，以及相似度。"""
    texts = item.get("texts") if isinstance(item.get("texts"), list) else []
    pieces = [str(t) for t in [item.get("name"), *texts] if t]
    scored = [(p, SequenceMatcher(None, _clean(p), _clean(text)).ratio()) for p in pieces]
    return max(scored, key=lambda x: x[1]) if scored else ("", 0.0)


def _on_image(item: dict, text: str) -> bool:
    """表格文案在图上原样出现。识别时常把一句文案拆成名称和补充文字两段（"长袖T恤" + "保暖亲肤"），
    两段按任意先后拼起来正好是表格文案，也算出现了：两段都必须原样在图上。"""
    target = _clean(text)
    if target in _item_text(item):
        return True
    texts = item.get("texts") if isinstance(item.get("texts"), list) else []
    pieces = [_clean(p) for p in [item.get("name"), *texts] if p]
    return any(i != j and target in pieces[i] + pieces[j] for i in range(len(pieces)) for j in range(len(pieces)))


def wording_diffs(item: dict, row: dict, scope: dict | None = None) -> list[tuple[str, str, float]]:
    """表格里要出现在图上的文案（短名称、利益点），图上没有原样出现的：[(表格文案, 图上最像的一条, 相似度)]。"""
    if scope is not None and not scope.get("all", True):
        texts = ([row["name"]] if scope.get("check_name") and row["name"] and len(_clean(row["name"])) <= MAX_DISPLAY_NAME else [])
        wanted_copy = scope.get("copy_texts") or set()
        texts += [t for t in row["copy"] if t in wanted_copy]
    else:
        texts = ([row["name"]] if row["name"] and len(_clean(row["name"])) <= MAX_DISPLAY_NAME else []) + row["copy"]
    return [(text, *_closest_piece(item, text)) for text in texts if _clean(text) and not _on_image(item, text)]


def field_diffs(item: dict, row: dict, shown: set[str], scope: dict | None = None) -> tuple[list[str], list[str]]:
    """返回 (数值不一致的字段, 图上没读到的字段)。shown：这张图上出现过的字段，整张图都没有的字段不比。"""
    allowed = None if (scope is None or scope.get("all", True)) else (scope.get("fields") or set())
    wrong, unread = [], []
    for f, table_value in row["values"].items():
        if allowed is not None and f not in allowed:
            continue
        if f not in shown:
            continue
        if f == "fill" and ("%" in table_value) != ("%" in str(item.get(f) or "%")):
            continue  # 表格写含绒比例、图上印的是充绒克重（或反过来），不是同一个指标
        if item.get(f) in (None, ""):
            unread.append(f)
        elif not _same(table_value, item.get(f)):
            wrong.append(f)
    return wrong, unread


def differences(item: dict, row: dict, shown: set[str], confirmed: frozenset = frozenset(),
                scope: dict | None = None) -> list[dict]:
    """图上这个商品和表格这一行的差异，每项 {"kind": 价格/文案/没读到, "label", "table", "image"}。
    confirmed：复核后确认图上写的就是表格文案的那些（第一遍识别认错了字）。"""
    wrong, unread = field_diffs(item, row, shown, scope)
    out = [{"kind": "价格", "label": FIELD_LABELS[f], "table": row["values"][f], "image": str(item.get(f))} for f in wrong]
    out += [{"kind": "文案", "label": "文案", "table": text, "image": (piece or item.get("name") or "").replace("\n", " ")}
            for text, piece, _sim in wording_diffs(item, row, scope) if text not in confirmed]
    out += [{"kind": "没读到", "label": FIELD_LABELS[f], "table": row["values"][f], "image": ""} for f in unread]
    return out


def judge(item: dict, row: dict, shown: set[str], confirmed: frozenset = frozenset(),
          scope: dict | None = None) -> tuple[str, list[str]]:
    diffs = differences(item, row, shown, confirmed, scope)
    kinds = {d["kind"] for d in diffs}
    if "价格" in kinds:
        status, used = "不一致", [d for d in diffs if d["kind"] != "没读到"]
    elif "文案" in kinds:
        status, used = "文案待确认", [d for d in diffs if d["kind"] == "文案"]
    elif "没读到" in kinds:
        return "未识别", ["图上没读到" + "、".join(d["label"] for d in diffs) + "，请人工看一下"]
    else:
        return "一致", []
    quote = lambda d, v: f" {v}" if d["kind"] == "价格" else f"「{v}」"
    return status, [f"{d['label']}：表格{quote(d, d['table'])}，图上{quote(d, d['image'])}" for d in used]


def _same_item(item: dict, again: list[dict]) -> dict | None:
    """第二遍识别结果里对应的那个商品：读出了名称就按名称找最像的（要足够像，一样像的取位置近的）；
    没读出名称才按位置取。不能先按位置取：第二遍多读出一个商品（例如 KV 大图）时位置会错开，
    相邻商品名称又常常很像（"保暖短羽绒服""高蓬锁暖羽绒服"），会拿隔壁商品的读数把真错误"确认"掉。"""
    name = _clean(item.get("name"))
    if not name:
        return again[item["_pos"] - 1] if 0 < item["_pos"] <= len(again) else None
    scored = [(SequenceMatcher(None, name, _clean(it.get("name"))).ratio(), -abs(i - (item["_pos"] - 1)), i)
              for i, it in enumerate(again)]
    best = max(scored, default=(0, 0, -1))
    return again[best[2]] if best[0] >= 0.8 else None


# ── 图片对应到表格分组：交给模型判断 ─────────────────────────────────────────
# 图片对应表格哪一组、从这一组第几个开始，要看文件夹名、文件名、图上的商品，规则写不全，交给模型判断。
# 模型只做对应，不碰数字：图上的内容是事先"盲读"出来的（读的时候不看表格），比对由程序完成。

ASSIGN_PROMPT = """你在帮电商运营核对首页成品图上的价格和文案。表格是对的，图片要以表格为准去检查。
下面给出表格的分组（每组有价格的商品按顺序列出），以及同一个文件夹里每张图的路径和图上识别出的商品（从左上角开始、从左到右、从上到下的顺序）。

请判断每张图对应表格的哪一组，以及图上第 1 个带价格的商品对应这一组第几个带价格的商品（start，从 1 开始）。
- 主要看文件夹名、文件名：例如"11-新品上市/女-服饰.png"对应"新品上市 / 女子 / 服饰"；"城市漫游/男/男子-3.jpg"是单品卡片，对应"城市漫游 / 男款"的第 3 个。
- 位置是固定的：表格这一组第 k 个带价格的商品，就印在图上第 k 个带价格的位置。图上的名称、价格和表格不一样，正是要报出来的错误，不能因此换组或错开位置去凑价格。
- 同一组的切片（_01、_02）、单品卡片要接着往下数（前面的切片没有商品时，下一张仍从第 1 个开始）；完整海报、修改版、不同尺寸从第 1 个开始。
- 同一张图在子文件夹里还有一份（例如文件夹名是日期 1104，或带"旧""备份""改"）时，判断哪份是正式版、哪份是旧版本：
  路径后面括号里是文件的修改时间，一般修改时间最新的那份是正式版；旧版本 group 填 null；拿不准时两份都核对。group 和 reason 要一致：reason 里说不核对，group 就填 null。
- 表格里不带价格的是 KV 位，对应图上不带价格的主推大图，不算在 start 的计数里；
  图上只有不带价格的大图时，start 填它对应这一组第几个 KV 位。
- 有的组（例如"KV"组）每个商品前面括号里写着它所属的模块（温度段、场景、品类等），每个商品各印在对应模块的主图上：
  模块文件夹里和模块同名的主图（不是男/女/童单品卡片），对应这一组里括号写着该模块的商品，start 填它在组里的序号。
- 和表格无关的图（导航、按钮、背景、活动规则），或者同一组已经有正式版、这张明显是旧版本的，group 填 null，并在 reason 里说明。

表格分组：
{groups}

这次要判断的图（{folder}）：
{images}
{others}

只输出 JSON 数组，每张图一项：[{{"image": 图片编号, "group": 分组编号或 null, "start": 数字, "reason": "一句话依据"}}]"""


ASSIGN_BATCH = 40       # 图片不多时一次交给模型判断，能看全版本关系；多了按模块分批
MAX_OTHER_PATHS = 300


def _group_catalog(sheets: list[Sheet]) -> list[dict]:
    """表格分组目录：给模型看的编号、名称和组里的商品。"""
    groups: dict[tuple, dict] = {}
    for sheet in sheets:
        for row in sheet.rows:
            key = (row["sheet"], tuple(row["group"]))
            entry = groups.setdefault(key, {"key": key, "name": group_name(row), "priced": [], "plain": []})
            (entry["priced"] if row["values"] else entry["plain"]).append(row)
    return [dict(g, id=i + 1) for i, g in enumerate(groups.values())]


def _describe_row(row: dict) -> str:
    """分组目录里的一行：序号列写的字（例如 KV 行写着"0~10℃"，对应哪个模块的线索）+ 名称 + 利益点文案。"""
    label = f"（{row['order']}）" if row["order"] and not str(row["order"]).isdigit() else ""
    copy = f"｜{'、'.join(row['copy'])}" if row["copy"] else ""
    return f"{label}{row['name'] or row['sku']}{copy}"


def _describe_groups(catalog: list[dict]) -> str:
    lines = []
    for g in catalog:
        priced = "；".join(f"{k + 1}.{_describe_row(r)}" for k, r in enumerate(g["priced"][:12]))
        plain = "；".join(f"{k + 1}.{_describe_row(r)}" for k, r in enumerate(g["plain"][:12]))
        lines.append(f"[{g['id']}] {g['name']}｜带价格：{priced or '无'}" + (f"｜KV 位：{plain}" if plain else ""))
    return "\n".join(lines)


def _describe_image(number: int, rel: str, items, date: str = "") -> str:
    if date:
        rel = f"{rel}（修改于 {date}）"
    if isinstance(items, Exception):
        return f"[{number}] {rel}：识别失败"
    if not items:
        return f"[{number}] {rel}：图上没有商品"
    shown = []
    for k, it in enumerate(items, 1):
        price = "、".join(f"{FIELD_LABELS[f]}{it.get(f)}" for f in ("save", "price") if it.get(f) not in (None, ""))
        shown.append(f"{k}.{it.get('name') or '（没读出名称）'}" + (f"（{price}）" if price else "（不带价格）"))
    return f"[{number}] {rel}：" + "；".join(shown)


async def assign_groups(folder: str, entries: list[tuple[str, object]], catalog: list[dict],
                        others: list[str] | None = None, dates: dict[str, str] | None = None) -> dict[str, dict]:
    """让模型判断这一批图（同一模块）每张对应表格哪一组、从第几个开始。返回 {图片路径: {"group": 目录项或 None, "start", "reason"}}。
    others：这次一起核对、但不在这一批的图片路径，只给模型判断版本关系用（例如同一张图在日期子文件夹里还有一份）。
    dates：{图片路径: 修改时间}，判断同一张图几份里哪份是正式版的依据。"""
    dates = dates or {}
    stamp = lambda rel: f"{rel}（修改于 {dates[rel]}）" if rel in dates else rel
    others_text = ("这次一起核对的其它图片（只用来判断版本关系，不用给它们结果）：\n" + "\n".join(map(stamp, others[:MAX_OTHER_PATHS]))
                   if others else "")
    prompt = ASSIGN_PROMPT.format(groups=_describe_groups(catalog), folder=folder or "用户给的文件夹",
                                  images="\n".join(_describe_image(i + 1, rel, items, dates.get(rel, ""))
                                                   for i, (rel, items) in enumerate(entries)),
                                  others=others_text)
    by_id = {g["id"]: g for g in catalog}
    out: dict[str, dict] = {}
    problems: dict[str, str] = {rel: "模型没有给出这张图的对应" for rel, _items in entries}
    for attempt in range(OCR_RETRIES + 1):
        todo = [n for n, (rel, _items) in enumerate(entries) if rel not in out]
        if not todo:
            break
        ask = prompt
        if attempt:  # 重试时告诉模型上次哪几张没答好
            ask += "\n\n上一次的回答有问题，请重新给出全部图片的结果，特别注意：\n" + "\n".join(
                f"图片 {n + 1}：{problems[entries[n][0]]}" for n in todo[:20])
        try:
            resp = await routed_chat_completion("check_llm", {"messages": [{"role": "user", "content": ask}],
                                                              "temperature": 0}, timeout=120)
            content = resp.json()["choices"][0]["message"]["content"] or ""
            answers = json.loads(re.search(r"\[.*\]", content, re.S).group(0))
        except Exception as exc:  # 线路断开、JSON 不完整都重试
            for n in todo:
                problems[entries[n][0]] = f"模型服务异常：{exc}"
            continue
        seen: dict[int, list[dict]] = {}
        for a in answers if isinstance(answers, list) else []:
            number = _answer_int(a.get("image")) if isinstance(a, dict) else None
            if number is not None and 1 <= number <= len(entries):
                seen.setdefault(number - 1, []).append(a)
        for n in todo:
            rel, items = entries[n]
            given = seen.get(n, [])
            if not given:
                problems[rel] = "模型没有给出这张图的对应"
                continue
            decisions = [_check_answer(a, items, by_id) for a in given]
            errors = [error for _decision, error in decisions if error]
            if errors:
                problems[rel] = errors[0]
            elif len({(d["group"] or {}).get("id") for d, _e in decisions}) > 1 or len({d["start"] for d, _e in decisions}) > 1:
                problems[rel] = "同一张图给出了不同的对应"
            else:
                out[rel] = decisions[0][0]
    # 重试用完仍没有有效对应的：明确标成"判断对应分组失败"，和模型明确判断"不对应表格"（group 为 null）区分开
    for rel, _items in entries:
        if rel not in out:
            out[rel] = {"group": None, "start": 1, "reason": f"判断对应分组失败：{problems[rel]}", "error": True}
    return out


def _answer_int(value) -> int | None:
    """模型编号只接受整数或 ASCII 整数字符串；不截断小数，也不把布尔值当编号。"""
    if type(value) is int:
        return value
    if isinstance(value, str) and re.fullmatch(r"-?[0-9]+", value.strip()):
        try:
            return int(value)
        except ValueError:  # 超长数字字符串可能超过 Python 的转换限制
            pass
    return None


def _check_answer(answer: dict, items, by_id: dict) -> tuple[dict | None, str]:
    """检查模型对一张图的回答：分组编号要在目录里（或明确填 null 表示不对应），start 要在这一组的范围内。
    返回 (对应, 问题)，有问题时对应为 None。"""
    reason = str(answer.get("reason") or "").strip()
    if "group" not in answer:  # 缺字段是回答不完整，不等于模型明确填了 null
        return None, "缺少 group（不对应表格时请明确填 null）"
    raw = answer.get("group")
    if raw is None:
        return {"group": None, "start": 1, "reason": reason}, ""
    group_id = _answer_int(raw)
    if group_id is None or group_id not in by_id:
        return None, f"分组编号 {raw} 不在表格分组目录里"
    group = by_id[group_id]
    start = _answer_int(answer.get("start"))
    if start is None:
        return None, f"start {answer.get('start')!r} 不是整数"
    if start < 1:
        return None, f"start {start} 必须从 1 开始"
    if isinstance(items, list) and items:
        # 和 pair_by_position 用同一份表格行：带价格的图对带价格的商品，只有不带价格大图的对 KV 位。
        # 必然配不上的回答（没有可对的行、start 超出范围）不能当成有效回答，否则这张图显示"已核对"却什么都没比
        priced = any(_has_price(it) for it in items)
        rows = group["priced"] if priced else group["plain"]
        if not rows:
            return None, (f"第 {raw} 组没有{'带价格的商品' if priced else ' KV 位'}，"
                          f"而这张图上{'有' if priced else '没读出'}价格，对应不上")
        if not 1 <= start <= len(rows):
            return None, f"start {start} 超出了第 {raw} 组的范围（1~{len(rows)}）"
    # 识别失败、没识别出商品的图不配对，不做行数上限检查，只用分组交代没核对的原因
    return {"group": group, "start": start, "reason": reason}, ""


def _has_price(item: dict) -> bool:
    return any(item.get(f) not in (None, "") for f in ("price", "save", "tag_price"))


def pair_by_position(items: list[dict], group: dict, start: int, reason: str) -> tuple[list[tuple[dict, dict]], list[dict]]:
    """按位置一一对应：图上第 k 个带价格的商品对这一组第 start+k-1 个带价格的商品；不带价格的（KV 大图）对 KV 位。
    图上只有不带价格的大图时（例如每个模块一张 KV 主图），start 指这一组第几个 KV 位。
    名称和价格不参与决定对应谁，只用来报差异。返回 (配对, 图上多出来的商品)。"""
    priced = [it for it in items if _has_price(it)]
    plain = [it for it in items if not _has_price(it)]
    if not priced:
        got = list(zip(plain, group["plain"][start - 1:]))
    else:
        got = list(zip(priced, group["priced"][start - 1:]))
        if start == 1:  # 接着上一张往下数的切片、单品卡片不再对 KV 位
            got += list(zip(plain, group["plain"]))
    for item, row in got:
        where = (f"表格这一组第 {group['priced'].index(row) + 1} 个带价格的商品" if row in group["priced"]
                 else f"表格这一组第 {group['plain'].index(row) + 1} 个 KV 位")
        item["_basis"] = f"对应到「{group['name']}」，{where}" + (f"（{reason}）" if reason else "")
    return sorted(got, key=lambda p: p[0]["_pos"]), priced[len(group["priced"][start - 1:]):]


PRUNE_FOLDERS_PROMPT = """你在帮电商运营做局部价格核对，现在只需要核对表格中「本次要核对的工作表/分组」，希望在读图之前先排除掉明显属于「本次不核对的工作表/分组」的子文件夹，节省识别时间。

规则：
- 只排除那些从文件夹名字就能**明确判断**属于「本次不核对的工作表/分组」、且不属于「本次要核对的工作表/分组」的文件夹。
- 文件夹名是通用的（如“首页”“修改”“最新”“待确认”“散图”“海报”“KV”）、看不出属于哪个工作表/模块、或者和本次要核对的内容可能相关的，**一律不要排除**（宁可多留，绝不漏检）。

本次要核对的工作表/分组：
{targets}

本次不核对的工作表/分组：
{skipped}

根目录（{base}）下的子文件夹列表：
{folders}

只输出 JSON：{{"skip": [明确可以排除的文件夹编号...]}}；如果没有明确可排除的，输出 {{"skip": []}}。"""


def target_and_skipped_groups(all_sheets: list[Sheet], wanted: set[str]) -> tuple[list[str], list[str]]:
    """按标记颜色把所有工作表里的分组拆成「含目标标记的分组」和「不含目标标记的分组」。"""
    targets, skipped = [], []
    for sheet in all_sheets:
        has_cell = _sheet_has_explicit_marks(sheet, wanted)
        sheet_hit: set[str] = set()
        sheet_miss: set[str] = set()
        for row in sheet.rows:
            gname = group_name(row)
            scope = row_check_scope(row, wanted, sheet_tab_color=sheet.tab_color, sheet_has_cell_marks=has_cell)
            if scope is not None:
                sheet_hit.add(gname)
            else:
                sheet_miss.add(gname)
        for g in dict.fromkeys(group_name(r) for r in sheet.rows):
            if g in sheet_hit:
                targets.append(g)
            elif g in sheet_miss:
                skipped.append(g)
    return targets, skipped


PRUNE_PATHS_BATCH = 150

PRUNE_PATHS_PROMPT = """你在帮电商运营做局部价格核对，现在只需要核对表格中「本次要核对的目标分组」，希望在读图之前先排除掉明显不需要核对的图片路径，节省看图时间。

可以明确排除的情况（必须同时不与「本次要核对的目标分组」冲突）：
1. 路径中的目录名或文件名明确属于「本次不核对的表格分组」中的其他工作表/模块、其他性别（男/女/童）或其他品类（例如目标只有「热销TOP榜 / 男子 / 跑鞋TOP榜」，则路径明确写着「儿童」「羽绒服」「外套」「卫衣」「裤装」「服饰」等可以排除）。
2. 路径明确属于其他独立活动模块目录，且不在「本次要核对的目标分组」中（例如目标只有热销TOP榜、新品上市、畅快开跑，而路径明确是「限时闪购」「品类推荐」「多件多折」「越冬羽绒」等其他模块）。
3. 路径明确是与商品铺品核对无关的页面装饰或辅助素材（例如「导航」「色卡」「背景」「底图」「浮标」「弹窗」「领券」「会员」「规则」「页头」「页尾」「利益点」等）。

必须保留（绝对不要排除）的情况：
- 路径与「本次要核对的目标分组」的任何一层（工作表/模块/性别/品类/KV）可能对应，包含简称、编号前缀或近似写法（如 7-热销TOP榜、男-鞋、KV、主图、头图）。
- 路径或文件名含糊、通用、看不出属于哪个模块/性别/品类（如 1.png、02.jpg、首页.jpg、修改版/1.png、待确认/a.png、散图/3.png）。
- 只要拿不准，一律保留（宁可多留几张，绝不漏检目标分组的任何一张图）。

本次要核对的目标分组：
{targets}

本次不核对的表格分组：
{skipped}

根目录（{base}）下待筛查的图片相对路径列表：
{paths}

只输出 JSON：{{"skip": [明确可以排除的图片编号...]}}；如果没有明确可排除的，输出 {{"skip": []}}。"""


async def prune_folders(base: str, folder_names: list[str], target_groups: list[str],
                        skipped_groups: list[str]) -> set[str]:
    """第二层剪枝：根据工作表/分组命中情况，用轻量文本模型排除明确无关的子文件夹，返回应跳过的文件夹名集合。"""
    if len(folder_names) < 2 or not target_groups or not skipped_groups:
        return set()
    prompt = PRUNE_FOLDERS_PROMPT.format(
        base=base or "当前文件夹",
        targets="\n".join(f"- {g}" for g in target_groups[:80]),
        skipped="\n".join(f"- {g}" for g in skipped_groups[:80]),
        folders="\n".join(f"[{i + 1}] {name}" for i, name in enumerate(folder_names[:120])),
    )
    try:
        resp = await routed_chat_completion("check_llm", {"messages": [{"role": "user", "content": prompt}],
                                                          "temperature": 0}, timeout=60)
        content = resp.json()["choices"][0]["message"]["content"] or ""
        match = re.search(r"\{.*\}", content, re.S)
        if not match:
            return set()
        parsed = json.loads(match.group(0))
        skip_ids = parsed.get("skip") if isinstance(parsed, dict) else []
        if not isinstance(skip_ids, list):
            return set()
        out = set()
        for raw in skip_ids:
            idx = _answer_int(raw)
            if idx is not None and 1 <= idx <= len(folder_names):
                out.add(folder_names[idx - 1])
        # 安全护栏：不能把所有文件夹全排掉
        return out if len(out) < len(folder_names) else set()
    except Exception:
        return set()


_GENERIC_PATH_TOKENS = {
    "首页", "修改", "修改版", "改版", "最新", "最新版", "待确认", "确认", "定稿", "终版", "最终版", "正式版",
    "新版", "旧版", "新", "旧", "散图", "海报", "大图", "主图", "头图", "长图", "切片", "切图",
    "商品", "产品", "商品图", "活动", "大促", "截图", "未分类", "其他", "其它", "杂图", "备用", "备份",
    "合集", "合图", "图片", "素材", "成图", "成品", "输出", "导出", "副本", "双11", "双12", "618",
    "kv", "banner", "img", "image", "pic", "photo", "wap", "pc", "app", "copy", "final", "new", "old",
}
_NON_PRODUCT_DECOR_EXACT = {
    "导航", "色卡", "底图", "背景", "浮标", "弹窗", "领券", "优惠券", "会员", "规则",
    "页头", "页尾", "页脚", "底部", "顶部", "利益点", "一级tab", "二级tab",
    "tab", "nav", "icon", "bg", "mask", "btn", "button",
}
_GENDER_SYNONYMS = {
    "男子": "男", "男款": "男", "男装": "男", "男鞋": "男", "男": "男",
    "女子": "女", "女款": "女", "女装": "女", "女鞋": "女", "女": "女",
    "儿童": "童", "童装": "童", "童鞋": "童", "大童": "童", "小童": "童", "童": "童",
}
_SEG_SPLIT_RE = re.compile(r"[-_.\s/\\()（）【】\[\]、，,+]+")
_LEADING_NUM_RE = re.compile(r"^(?:\d+(?:\.\d+)*|[vV]\d+|#)+")
_TRAILING_NUM_RE = re.compile(r"(?:\d+|[vV]\d+)$")
_CATEGORY_SUFFIX_RE = re.compile(r"(?:top榜|榜单|热榜|榜|专区|模块|系列|品类)$", re.I)


def _extract_semantic_tokens(raw_text: str, *, keep_generic: bool = False) -> set[str]:
    """从路径片段或表格分组名里提取规范化语义词（含性别归一化与常见榜单词干），默认过滤纯编号和通用词。"""
    tokens: set[str] = set()
    for piece in _SEG_SPLIT_RE.split(raw_text or ""):
        low = piece.strip().lower()
        if not low:
            continue
        cleaned = _TRAILING_NUM_RE.sub("", _LEADING_NUM_RE.sub("", low)).strip()
        for cand in (low, cleaned):
            if not cand or cand.isdigit() or re.fullmatch(r"[a-z]\d*|\d+[a-z]?|v\d+", cand):
                continue
            if not keep_generic and cand in _GENERIC_PATH_TOKENS:
                continue
            tokens.add(cand)
            if cand in _GENDER_SYNONYMS:
                tokens.add(_GENDER_SYNONYMS[cand])
            else:
                for gword, gnorm in _GENDER_SYNONYMS.items():
                    if len(gword) >= 2 and gword in cand:
                        tokens.add(gnorm)
            stem = _CATEGORY_SUFFIX_RE.sub("", cand).strip()
            if len(stem) >= 2 and (keep_generic or stem not in _GENERIC_PATH_TOKENS):
                tokens.add(stem)
    return tokens


def _path_semantic_tokens(rel_path: str, *, keep_generic: bool = False) -> set[str]:
    parts = [p for p in re.split(r"[/\\]", rel_path or "") if p]
    if not parts:
        return set()
    parts[-1] = re.sub(r"\.[A-Za-z0-9]{1,5}$", "", parts[-1])
    tokens: set[str] = set()
    for part in parts:
        tokens.update(_extract_semantic_tokens(part, keep_generic=keep_generic))
    return tokens


def _build_prune_guard_context(target_groups: list[str], skipped_groups: list[str]) -> dict:
    """构建确定性代码层剪枝证据上下文：目标分组签名、全局独占排除词与按工作表粒度的独占排除词。"""
    target_all: set[str] = set()
    skipped_all: set[str] = set()
    target_sheets: set[str] = set()
    skipped_sheets: set[str] = set()
    target_by_sheet: dict[str, set[str]] = {}
    skipped_by_sheet: dict[str, set[str]] = {}
    sheet_keys: dict[str, set[str]] = {}
    target_group_sigs: list[tuple[set[str], set[str]]] = []

    def _split_group(g: str) -> tuple[str, set[str], set[str]]:
        segs = [s.strip() for s in g.split("/") if s.strip()]
        sheet = segs[0] if segs else ""
        # 工作表名本身可能是“首页”等通用词，匹配工作表归属时必须保留
        s_toks = _extract_semantic_tokens(sheet, keep_generic=True)
        sub_toks: set[str] = set()
        for seg in segs[1:]:
            sub_toks.update(_extract_semantic_tokens(seg))
        return sheet, s_toks, sub_toks

    for g in target_groups:
        sheet, s_toks, sub_toks = _split_group(g)
        target_all.update(_extract_semantic_tokens(sheet) | sub_toks)
        target_sheets.update(s_toks)
        target_group_sigs.append((s_toks, sub_toks))
        if sheet:
            sheet_keys.setdefault(sheet, set()).update(s_toks)
            target_by_sheet.setdefault(sheet, set()).update(sub_toks)

    for g in skipped_groups:
        sheet, s_toks, sub_toks = _split_group(g)
        skipped_all.update(_extract_semantic_tokens(sheet) | sub_toks)
        skipped_sheets.update(s_toks)
        if sheet:
            sheet_keys.setdefault(sheet, set()).update(s_toks)
            skipped_by_sheet.setdefault(sheet, set()).update(sub_toks)

    global_exclusive = {t for t in (skipped_all - target_all) if len(t) >= 2 or t in {"男", "女", "童"}}
    global_target_only = {t for t in (target_all - skipped_all) if len(t) >= 2 or t in {"男", "女", "童"}}
    skipped_only_sheets = {t for t in (skipped_sheets - target_sheets) if len(t) >= 2}
    per_sheet_exclusive: list[tuple[set[str], set[str], set[str]]] = []
    for sheet, s_toks in sheet_keys.items():
        if not s_toks:
            continue
        t_sub = target_by_sheet.get(sheet, set())
        k_sub = skipped_by_sheet.get(sheet, set())
        excl = {t for t in (k_sub - t_sub) if len(t) >= 2 or t in {"男", "女", "童"}}
        t_only = {t for t in (t_sub - k_sub) if len(t) >= 2 or t in {"男", "女", "童"}}
        if excl:
            per_sheet_exclusive.append((s_toks, excl, t_only))

    target_raw_lower = " ".join(target_groups).lower()
    allowed_decor_exact = {d for d in _NON_PRODUCT_DECOR_EXACT if d not in target_raw_lower}
    return {
        "target_all": target_all,
        "target_sheets": target_sheets,
        "target_group_sigs": target_group_sigs,
        "skipped_only_sheets": skipped_only_sheets,
        "global_exclusive": global_exclusive,
        "global_target_only": global_target_only,
        "per_sheet_exclusive": per_sheet_exclusive,
        "allowed_decor_exact": allowed_decor_exact,
    }


def _token_matches_cue(path_tokens: set[str], cue: str) -> bool:
    if cue in path_tokens:
        return True
    if len(cue) >= 2:
        return any(cue in tok for tok in path_tokens)
    return False


def _is_pure_decor_path(rel_path: str, path_tokens: set[str], guard_ctx: dict) -> bool:
    """仅当路径本身不命中任何目标词，且所有非通用语义词都精确匹配纯装饰词表时，才按纯装饰放行排除（绝不做子串误伤“领券后价”等促销图）。"""
    if any(_token_matches_cue(path_tokens, t) for t in guard_ctx["target_all"]):
        return False
    parts = [p for p in re.split(r"[/\\]", rel_path or "") if p]
    if not parts:
        return False
    parts[-1] = re.sub(r"\.[A-Za-z0-9]{1,5}$", "", parts[-1])
    matched_decor = False
    for part in parts:
        part_tokens = _extract_semantic_tokens(part)
        for tok in part_tokens:
            if tok in guard_ctx["allowed_decor_exact"]:
                matched_decor = True
            else:
                return False
    return matched_decor


def _can_safely_prune_path(rel_path: str, guard_ctx: dict) -> bool:
    """代码层强制防误删守卫：先让明确的目标命中否决剪枝，再仅放行纯装饰或唯一归属被排除分组的路径。"""
    path_tokens = _path_semantic_tokens(rel_path)
    if not path_tokens:
        return False
    path_all_tokens = _path_semantic_tokens(rel_path, keep_generic=True)
    top_dir = rel_path.split("/", 1)[0] if "/" in rel_path else ""
    top_dir_tokens = _extract_semantic_tokens(top_dir, keep_generic=True) if top_dir else set()

    # 1. 目标否决（最高优先级）
    # 1a. 命中全局目标独占词，禁止剪枝
    if any(_token_matches_cue(path_tokens, to) for to in guard_ctx["global_target_only"]):
        return False
    # 1b. 完整命中任一目标分组（工作表 + 子分组，或在非跳过-only 顶级目录下命中全部子分组词），禁止被跨表词误伤
    in_skipped_only_top_dir = bool(
        top_dir_tokens
        and any(_token_matches_cue(top_dir_tokens, ss) for ss in guard_ctx["skipped_only_sheets"])
        and not any(_token_matches_cue(top_dir_tokens, ts) for ts in guard_ctx["target_sheets"])
    )
    for t_sheet_toks, t_sub_toks in guard_ctx["target_group_sigs"]:
        sheet_matched = bool(t_sheet_toks and any(_token_matches_cue(path_all_tokens, st) for st in t_sheet_toks))
        sub_matched = bool(t_sub_toks and all(_token_matches_cue(path_tokens, sub) for sub in t_sub_toks))
        if sub_matched and (sheet_matched or not in_skipped_only_top_dir):
            return False
    # 1c. 命中同工作表内的目标独占子分组词，禁止剪枝
    for sheet_toks, _sheet_excl, sheet_target_only in guard_ctx["per_sheet_exclusive"]:
        if any(_token_matches_cue(path_all_tokens, st) for st in sheet_toks):
            if any(_token_matches_cue(path_tokens, to) for to in sheet_target_only):
                return False

    # 2. 明确纯装饰素材（严格整词匹配，不含任何目标词或促销组合词）
    if _is_pure_decor_path(rel_path, path_tokens, guard_ctx):
        return True

    # 3. 命中同一工作表/模块下的独占不核对子分组词（例如 首页/女/跑鞋 或 新品上市/女-鞋履）
    matched_any_target_sheet = any(_token_matches_cue(path_all_tokens, ts) for ts in guard_ctx["target_sheets"])
    for sheet_toks, sheet_excl, _sheet_target_only in guard_ctx["per_sheet_exclusive"]:
        if any(_token_matches_cue(path_all_tokens, st) for st in sheet_toks):
            if any(_token_matches_cue(path_tokens, ex) for ex in sheet_excl):
                return True

    # 4. 命中本次不核对分组的全局独占词；若路径已归属某个目标工作表，不允许仅凭其他工作表名跨表跳过
    for cue in guard_ctx["global_exclusive"]:
        if matched_any_target_sheet and cue in guard_ctx["skipped_only_sheets"]:
            continue
        if _token_matches_cue(path_tokens, cue):
            return True

    # 其余缺乏明确排除依据的路径（含通用/模糊路径、未知目录名）一律交回识图，绝不静默漏检
    return False


async def prune_image_paths(base: str, rel_paths: list[str], target_groups: list[str],
                            skipped_groups: list[str]) -> set[str]:
    """第三层剪枝（文件相对路径级）：结合模型筛查与代码层硬守卫，仅排除有明确排除依据的无关图片，含糊路径强制保留。"""
    unique_paths = list(dict.fromkeys(rel_paths))
    if len(unique_paths) < 2 or not target_groups or not skipped_groups:
        return set()

    guard_ctx = _build_prune_guard_context(target_groups, skipped_groups)
    targets_text = "\n".join(f"- {g}" for g in target_groups[:80])
    skipped_text = "\n".join(f"- {g}" for g in skipped_groups[:120])

    async def _prune_chunk(chunk: list[str]) -> set[str]:
        prompt = PRUNE_PATHS_PROMPT.format(
            base=base or "当前文件夹",
            targets=targets_text,
            skipped=skipped_text,
            paths="\n".join(f"[{i + 1}] {rel}" for i, rel in enumerate(chunk)),
        )
        try:
            resp = await routed_chat_completion(
                "check_llm",
                {"messages": [{"role": "user", "content": prompt}], "temperature": 0},
                timeout=60,
            )
            content = resp.json()["choices"][0]["message"]["content"] or ""
            match = re.search(r"\{.*\}", content, re.S)
            if not match:
                return set()
            parsed = json.loads(match.group(0))
            skip_ids = parsed.get("skip") if isinstance(parsed, dict) else []
            if not isinstance(skip_ids, list):
                return set()
            skipped: set[str] = set()
            for raw in skip_ids:
                idx = _answer_int(raw)
                if idx is not None and 1 <= idx <= len(chunk):
                    candidate = chunk[idx - 1]
                    if _can_safely_prune_path(candidate, guard_ctx):
                        skipped.add(candidate)
            return skipped
        except Exception:
            return set()

    chunks = [unique_paths[i:i + PRUNE_PATHS_BATCH] for i in range(0, len(unique_paths), PRUNE_PATHS_BATCH)]
    chunk_results = await asyncio.gather(*(_prune_chunk(c) for c in chunks))
    out: set[str] = set()
    for part in chunk_results:
        out.update(part)
    # 安全护栏：不能把所有图片全排掉
    return out if len(out) < len(unique_paths) else set()


async def run_check(images: list[tuple[str, object]], sheets: list[Sheet], notify=None, base: str = "",
                    dates: dict[str, str] | None = None, wanted_colors: set[str] | None = None) -> dict:
    """images：[(相对路径, 读取函数)]，读取函数返回图片内容。notify(文字)：进度提示。dates：{相对路径: 修改时间}。
    base：用户给的文件夹路径。用户直接指到模块文件夹（例如 …/11-新品上市）时，模块名只在这里，对应时要带上。
    wanted_colors：只核对标了这些颜色的单元格/行（仍用完整分组做顺位对齐，避免位置错位）。"""
    async def say(text: str):
        if notify:
            await notify(text)

    await say(f"正在识别图片 0/{len(images)}")
    sem = asyncio.Semaphore(OCR_CONCURRENCY)
    cache: dict[str, asyncio.Task] = {}
    done = 0

    async def one(rel: str, loader):
        nonlocal done
        try:
            data = await asyncio.to_thread(loader)
            digest = hashlib.md5(data).hexdigest()
            if digest not in cache:  # 内容完全相同的图（各版本文件夹里的重复文件）只识别一次

                async def recognise():
                    async with sem:
                        return await ocr_image(data)
                cache[digest] = asyncio.ensure_future(recognise())
            return await cache[digest]
        except Exception as exc:
            return exc
        finally:
            done += 1
            await say(f"正在识别图片 {done}/{len(images)}")

    results = await asyncio.gather(*[one(rel, loader) for rel, loader in images])
    failed, small, empty = [], 0, []
    read: dict[str, object] = {}  # 图片路径 → 识别出的商品（或识别失败的异常、空列表）
    for (rel, _loader), result in zip(images, results):
        if isinstance(result, Exception):
            failed.append(f"{rel}：{result}")
        elif result is None:  # 按钮、tab 之类的小图，不需要核对，也不交给模型判断
            small += 1
            continue
        elif not result:
            empty.append(rel)
        else:
            parts = [p for p in re.split(r"[/\\]", rel) if p]
            result = [sanitize_item(it) for it in result]
            shown = {f for f in FIELD_LABELS if any(it.get(f) not in (None, "") for it in result)}
            result = [dict(it, _image=rel, _path=parts, _pos=i + 1, _shown=shown) for i, it in enumerate(result)]
        read[rel] = result

    # 交给模型判断每张图对应哪一组：图不多时一次全给，能看全切片、单品卡片和各版本的关系；
    # 多了按模块（第一级文件夹）分批，每批附上其它图片的路径，用来判断版本关系
    catalog = _group_catalog(sheets)
    batches: dict[str, list[tuple[str, object]]] = {}
    for rel, result in read.items():
        key = "" if len(read) <= ASSIGN_BATCH or "/" not in rel else rel.split("/", 1)[0]
        batches.setdefault(key, []).append((rel, result))
    await say(f"正在判断 {len(read)} 张图对应表格哪一组")
    decisions: dict[str, dict] = {}
    everything = list(read)
    for answer in await asyncio.gather(*[
            assign_groups("/".join(p for p in (base, key) if p), entries, catalog,
                          [rel for rel in everything if rel not in dict(entries)] if len(batches) > 1 else None,
                          dates=dates)
            for key, entries in batches.items()]):
        decisions.update(answer)

    sheet_meta = ({s.name: (s.tab_color, _sheet_has_explicit_marks(s, wanted_colors)) for s in sheets}
                  if wanted_colors else {})
    scoped_pairs: list[tuple[dict, dict, dict | None]] = []
    unmatched, covered, assigned = [], set(), []
    for rel, result in read.items():
        decision = decisions.get(rel) or {"group": None, "start": 1, "reason": "判断对应分组失败：模型没有给出对应",
                                          "error": True}
        group = decision["group"]
        # unassigned：没能判断对应哪一组（模型服务异常或回答无效），没有核对；skipped：模型明确判断不对应表格
        status = ("unassigned" if decision.get("error") else "failed" if isinstance(result, Exception)
                  else "empty" if not result else "skipped" if group is None else "read")
        assigned.append({"image": rel, "group": group["key"] if group else None, "status": status,
                         "reason": decision["reason"]})
        if status != "read":
            if status == "skipped" and result:
                unmatched.extend(result)
            continue
        got, extra = pair_by_position(result, group, decision["start"], decision["reason"])
        unmatched.extend(extra)
        for item, row in got:
            if wanted_colors:
                tab_color, has_cell = sheet_meta.get(row["sheet"], (None, False))
                scope = row_check_scope(row, wanted_colors, sheet_tab_color=tab_color, sheet_has_cell_marks=has_cell)
                if scope is None:
                    continue
            else:
                scope = None
            covered.add((row["sheet"], row["index"]))
            scoped_pairs.append((item, row, scope))

    # 文案对不上的再确认一遍，按图片分组：
    # - 重新读一遍图，读出来的文字里有表格文案 → 第一遍漏读或读错了；
    # - 只差一两个字的（容易被"读顺"），还要二选一复核也认定图上是表格的写法，两者都成立才不报。漏报比误报严重。
    loaders = dict(images)
    doubts: dict[str, list[tuple[int, str, str, bool]]] = {}
    confirmed: dict[int, set[str]] = {}
    for idx, (item, row, scope) in enumerate(scoped_pairs):
        for text, piece, sim in wording_diffs(item, row, scope):
            near = bool(piece) and sim >= VERIFY_SIMILARITY
            if near and row.get("from_image"):  # 表格来自截图：分不清是截图读错还是图上写错，不报
                confirmed.setdefault(idx, set()).add(text)
            else:
                doubts.setdefault(item["_image"], []).append((idx, text, piece, near))
    if doubts:
        await say(f"图片识别完成，正在复核 {len(doubts)} 张图上对不上的文案")

    async def recheck(rel: str, todo: list[tuple[int, str, str, bool]]):
        async with sem:
            try:
                data = await asyncio.to_thread(loaders[rel])
                seen = " ".join(_item_text(it) for it in (await ocr_image(data) or []))
            except Exception:
                return [False] * len(todo)
            reread = [_clean(text) in seen for _idx, text, _piece, _near in todo]
            close = [(n, text, piece) for n, (_idx, text, piece, near) in enumerate(todo) if near and reread[n]]
            if close:
                verdicts = await verify_wording(data, [(text, piece) for _n, text, piece in close])
                for (n, _text, _piece), ok in zip(close, verdicts):
                    reread[n] = ok
            return reread

    for todo, verdicts in zip(doubts.values(), await asyncio.gather(*[recheck(rel, todo) for rel, todo in doubts.items()])):
        for (idx, text, _piece, _near), ok in zip(todo, verdicts):
            if ok:
                confirmed.setdefault(idx, set()).add(text)

    # 数字不一致的再读一遍图：两遍读数不同、且第二遍和表格一致的，是第一遍读错了，不算不一致
    suspects: dict[str, list[tuple[dict, dict, list[str]]]] = {}
    for item, row, scope in scoped_pairs:
        wrong, _unread = field_diffs(item, row, item["_shown"], scope)
        if wrong:
            suspects.setdefault(item["_image"], []).append((item, row, wrong))

    if suspects:
        await say(f"正在重新读取 {len(suspects)} 张数字对不上的图，确认不是读错")

    async def reread(rel: str):
        async with sem:
            try:
                again = await ocr_image(await asyncio.to_thread(loaders[rel]))
            except Exception:
                return None
            return [sanitize_item(it) for it in again] if again else None

    for (rel, todo), again in zip(suspects.items(), await asyncio.gather(*[reread(rel) for rel in suspects])):
        if not again:
            continue
        for item, row, wrong in todo:
            second = _same_item(item, again)
            for f in wrong:
                if second is not None and _same(row["values"][f], second.get(f)):
                    item[f] = second.get(f)

    records = []
    for idx, (item, row, scope) in enumerate(scoped_pairs):
        status, problems = judge(item, row, item["_shown"], frozenset(confirmed.get(idx, ())), scope)
        records.append({"status": status, "problems": problems, "item": item, "row": row,
                        "diffs": differences(item, row, item["_shown"], frozenset(confirmed.get(idx, ())), scope)})
    # 以表格为准：只报表格里的内容在图上对不上的。
    # "表格有、图上没找到"只看这次核对到的分组：只核对一个模块文件夹时，不把整份表其他模块都列进来
    touched = {a["group"] for a in assigned if a["group"]}
    uncovered = []
    for sheet in sheets:
        tab_color, has_cell = sheet_meta.get(sheet.name, (None, False))
        for row in sheet.rows:
            if (row["sheet"], tuple(row["group"])) not in touched or (row["sheet"], row["index"]) in covered:
                continue
            if wanted_colors:
                if row_check_scope(row, wanted_colors, sheet_tab_color=tab_color, sheet_has_cell_marks=has_cell) is not None:
                    uncovered.append(row)
            elif row["values"]:
                uncovered.append(row)
    unassigned = [f"{a['image']}：{a['reason']}" for a in assigned if a["status"] == "unassigned"]
    return {"records": records, "unmatched": unmatched, "uncovered": uncovered, "failed": failed, "assigned": assigned,
            "unassigned": unassigned,
            "skipped_small": small, "no_product_images": empty, "image_count": len(images)}


# ── 核对范围（以表格为准）────────────────────────────────────────────────────

def group_name(row: dict) -> str:
    return " / ".join([row["sheet"], *row["group"]])


def coverage(sheets: list[Sheet], result: dict, whole_sheets: bool = False,
             wanted_colors: set[str] | None = None) -> list[dict]:
    """以表格为准，按分组交代这次的核对情况：核对无误、有问题、部分商品没核对到、没有核对（附原因）。
    范围按输入来定：有图（包括识别失败、没识别出商品的）对应到的分组；
    whole_sheets=True（用户点名了工作表或按标记颜色筛选）时，这些工作表里命中范围的每一组都算在范围里。
    只核对一个子文件夹时，不把同一工作表的其它分组都列成"没有核对"（它们见 groups_without_images）。"""
    records, assigned = result["records"], result.get("assigned", [])
    touched = _touched_groups(result)
    groups: dict[tuple, list[dict]] = {}
    for sheet in sheets:
        has_cell = _sheet_has_explicit_marks(sheet, wanted_colors) if wanted_colors else False
        for row in sheet.rows:
            key = (row["sheet"], tuple(row["group"]))
            if wanted_colors:
                in_scope = row_check_scope(row, wanted_colors, sheet_tab_color=sheet.tab_color,
                                           sheet_has_cell_marks=has_cell) is not None
            else:
                in_scope = bool(row["values"])
            if in_scope and (key in touched or whole_sheets):
                groups.setdefault(key, []).append(row)
    names = {key: group_name(rows[0]) for key, rows in groups.items()}
    for r in records:  # 只有 KV 位（不带价格）的组：核对到了文案，也要在分组结论里交代
        key = (r["row"]["sheet"], tuple(r["row"]["group"]))
        if key not in groups:
            groups[key], names[key] = [], group_name(r["row"])
    why_not = {"failed": "识别失败", "empty": "上没识别出商品"}
    out = []
    for key, rows in groups.items():
        recs = [r for r in records if (r["row"]["sheet"], tuple(r["row"]["group"])) == key]
        checked = {id(r["row"]) for r in recs}
        missing = [r for r in rows if id(r) not in checked]
        priced_ids = {id(r) for r in rows}  # 只数带价格的商品；KV 位的文案问题在卡片和明细里照样列出
        bad = list(dict.fromkeys(id(r["row"]) for r in recs if r["status"] != "一致"))
        bad_priced = [b for b in bad if b in priced_ids]
        # 没核对到的原因：对应到这一组、但没读出来的图（识别失败排在前面）
        unread = sorted((a for a in assigned if a["group"] == key and a["status"] in why_not),
                        key=lambda a: a["status"] != "failed")
        reason = "；".join(f"图片 {a['image']} {why_not[a['status']]}" for a in unread[:3]) + ("等" if len(unread) > 3 else "")
        count_label = "表格里标记核对的商品数" if wanted_colors else "表格里有价格的商品数"
        entry = {"分组": names[key], count_label: len(rows),
                 "核对到的商品数": len(rows) - len(missing), "有问题的商品数": len(bad_priced),
                 "图片": list(dict.fromkeys(r["item"]["_image"] for r in recs))[:6]}
        if len(bad) > len(bad_priced):
            entry["KV 位有问题的商品数"] = len(bad) - len(bad_priced)
        if not recs:
            entry["结果"] = "没有核对"
            entry["原因"] = reason or "文件夹里没找到对应这一组的图片"
        elif bad:
            entry["结果"] = "有问题"
        elif missing:
            entry["结果"] = "部分没核对"
        else:
            entry["结果"] = "核对无误"
        if missing and recs:
            entry["没核对到的商品"] = [f"{r['sku']} {r['name']}".strip() for r in missing]
            entry["原因"] = reason or "这些商品在对应的图上没找到"
        out.append(entry)
    order = {"有问题": 0, "没有核对": 1, "部分没核对": 2, "核对无误": 3}
    return sorted(out, key=lambda e: order[e["结果"]])


def _touched_groups(result: dict) -> set[tuple]:
    return ({(r["row"]["sheet"], tuple(r["row"]["group"])) for r in result["records"]}
            | {a["group"] for a in result.get("assigned", []) if a["group"]})


def groups_without_images(sheets: list[Sheet], result: dict, wanted_colors: set[str] | None = None) -> list[str]:
    """这次核对到的工作表里，文件夹中没有任何图对应到的带价格分组。不算进结论（用户可能只给了一个子文件夹），
    单独告诉用户：核对整个活动时，它们可能是漏做了图，或图放在别的文件夹。"""
    touched = _touched_groups(result)
    sheets_touched = {key[0] for key in touched}
    names = []
    for sheet in sheets:
        if sheet.name not in sheets_touched:
            continue
        has_cell = _sheet_has_explicit_marks(sheet, wanted_colors) if wanted_colors else False
        for row in sheet.rows:
            if (row["sheet"], tuple(row["group"])) in touched:
                continue
            if wanted_colors:
                if row_check_scope(row, wanted_colors, sheet_tab_color=sheet.tab_color, sheet_has_cell_marks=has_cell) is not None:
                    names.append(group_name(row))
            elif row["values"]:
                names.append(group_name(row))
    return list(dict.fromkeys(names))


def coverage_summary(groups: list[dict]) -> str:
    count = lambda status: sum(e["结果"] == status for e in groups)
    parts = [f"{count(s)} 组{s}" for s in ("核对无误", "有问题", "部分没核对", "没有核对") if count(s)]
    return f"表格这次涉及 {len(groups)} 组：" + "，".join(parts) if groups else "没有核对到表格里的任何一组"

