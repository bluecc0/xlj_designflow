#!/usr/bin/env python3
"""按样张版式拼模卡。

两种版式：
  card      A 版模卡总览：主视觉 + 4 头像(2x2) + 全身正面/侧面(+可选背面) + 信息栏
  headturn  B 版白底转面序列：N 格等宽竖幅（默认 4 格），无信息栏

每一格用"填满裁切"贴入，生成时请按 references/photo-style.md 的比例出图，避免裁到头。
缺哪一格就留空（浅灰块，不放占位图、不写字）。
生成尺寸：主视觉 2:3、头像 3:4、B 版和全身 9:16（全身格拼版时裁掉两侧背景）。
"""
import argparse
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

TYPES = {  # 仅在使用者没给身高/三围时作默认值
    "female_m": {"height": "170cm", "bwh": "74-59-82"},
    "female_l": {"height": "180-185cm", "bwh": "89/67/92"},
    "male": {"height": None, "bwh": None},
}

REG = [
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc",
    "/System/Library/Fonts/PingFang.ttc",
    "/System/Library/Fonts/Hiragino Sans GB.ttc",
    "/System/Library/Fonts/STHeiti Medium.ttc",
    "C:/Windows/Fonts/msyh.ttc",
    "C:/Windows/Fonts/msyh.ttf",
    "C:/Windows/Fonts/simhei.ttf",
    "C:/Windows/Fonts/simsun.ttc",
]
BOLD = [
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc",
    "/System/Library/Fonts/STHeiti Medium.ttc",
    "/System/Library/Fonts/PingFang.ttc",
    "/System/Library/Fonts/Hiragino Sans GB.ttc",
    "C:/Windows/Fonts/msyhbd.ttc",
    "C:/Windows/Fonts/msyhbd.ttf",
    "C:/Windows/Fonts/msyh.ttc",
    "C:/Windows/Fonts/simhei.ttf",
]

EMPTY = (232, 232, 230)
INK = (20, 20, 20)
GRAY = (110, 110, 112)


def font(cands, size):
    for p in cands:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                continue
    sys.exit("找不到可用中文字体（Noto Sans CJK / PingFang / 微软雅黑 / 黑体），无法写信息栏。")


def _check_allowed_input(path):
    """在 DesignFlow 沙箱运行时（设置了环境变量），仅允许读取已鉴权的输入图片或技能目录内文件。"""
    raw = os.environ.get("DESIGNFLOW_ALLOWED_INPUTS")
    if raw is None:
        return
    try:
        allowed = {Path(p).resolve() for p in json.loads(raw)}
    except (ValueError, TypeError):
        allowed = set()
    target = Path(path).resolve()
    skill_root = os.environ.get("DESIGNFLOW_ALLOWED_SKILL_ROOT")
    in_skill = False
    if skill_root:
        try:
            in_skill = target.is_relative_to(Path(skill_root).resolve())
        except OSError:
            in_skill = False
    if target not in allowed and not in_skill:
        sys.exit("拒绝读取未授权的本地图片路径，请使用对话中的图片 ID")


def _check_allowed_output(path):
    """在 DesignFlow 沙箱运行时，仅允许写入后端分配的输出路径。"""
    allowed_out = os.environ.get("DESIGNFLOW_ALLOWED_OUTPUT")
    if allowed_out is None:
        return
    if Path(path).resolve() != Path(allowed_out).resolve():
        sys.exit("拒绝写入未授权的输出路径，请使用 {output_file}")


def place(canvas, path, box, focus=(0.5, 0.5)):
    """把图填满裁切贴到 box=(x,y,w,h)。path 为空则留空块。"""
    x, y, w, h = box
    if not path:
        ImageDraw.Draw(canvas).rectangle([x, y, x + w - 1, y + h - 1], fill=EMPTY)
        return
    _check_allowed_input(path)
    if not os.path.exists(path):
        sys.exit(f"文件不存在：{path}")
    img = Image.open(path).convert("RGB")
    canvas.paste(ImageOps.fit(img, (w, h), Image.LANCZOS, centering=focus), (x, y))


def ai_mark(canvas, box):
    """右下角半透明"AI生成"标识。"""
    x, y, w, h = box
    f = font(REG, 30)
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    tw = d.textlength("AI生成", font=f)
    bw, bh = int(tw + 36), 52
    bx, by = x + w - bw - 24, y + h - bh - 24
    d.rounded_rectangle([bx, by, bx + bw, by + bh], radius=10, fill=(255, 255, 255, 70), outline=(255, 255, 255, 120), width=2)
    d.text((bx + 18, by + 6), "AI生成", font=f, fill=(255, 255, 255, 170))
    canvas.alpha_composite(layer) if canvas.mode == "RGBA" else canvas.paste(Image.alpha_composite(canvas.convert("RGBA"), layer).convert("RGB"))


def build_card(a):
    t = TYPES[a.type]
    height = a.height or t["height"]
    bwh = a.bwh or t["bwh"]
    # 比例：主视觉 2:3、头像 3:4 均与生成尺寸一致；全身格裁成窄幅（只裁背景）
    # 默认纯图拼合（无信息栏，2687×1200）；仅当显式传入 --name 时才在底部追加信息栏
    has_bar = bool(str(a.name or "").strip())
    PH, BAR = 1200, (196 if has_bar else 0)
    hero_w, head_w, head_h, fw1, fw2 = 800, 450, 600, 504, 483
    fulls = [(a.full_front, fw1), (a.full_side, fw2)] + ([(a.full_back, fw2)] if a.full_back else [])
    W = hero_w + 2 * head_w + sum(w for _, w in fulls)
    canvas = Image.new("RGB", (W, PH + BAR), (255, 255, 255))

    place(canvas, a.hero, (0, 0, hero_w, PH), (0.5, 0.5))
    heads = [(a.head_front, 0, 0), (a.head_left, 1, 0), (a.head_right, 0, 1), (a.head_profile, 1, 1)]
    for p, cx, ry in heads:
        place(canvas, p, (hero_w + cx * head_w, ry * head_h, head_w, head_h), (0.5, 0.5))
    x = hero_w + 2 * head_w
    for p, w in fulls:
        place(canvas, p, (x, 0, w, PH), (0.5, 0.5))
        x += w

    if a.ai_label:
        ai_mark(canvas, (0, 0, W, PH))

    if not has_bar:
        return canvas

    # 信息栏（仅在显式传入 --name 时绘制；超宽时按比例缩小字号，避免左右裁切）
    d = ImageDraw.Draw(canvas)
    ethnicity = a.ethnicity if a.ethnicity is not None else "东亚裔"
    fields = []
    if ethnicity: fields.append(f"族裔:{ethnicity}")
    if a.age: fields.append(f"年龄:{a.age}")
    if height: fields.append(f"身高:{height}")
    if bwh: fields.append(f"三围:{bwh}")
    info = "  /  ".join(fields)
    name_size, info_size, gap = 90, 46, (70 if info else 0)
    fn, ff = font(BOLD, name_size), font(REG, info_size)
    nw = d.textlength(a.name, font=fn)
    iw = d.textlength(info, font=ff) if info else 0
    max_w = W - 80
    total_w = nw + gap + iw
    if total_w > max_w and total_w > 0:
        scale = max_w / total_w
        name_size = max(24, int(name_size * scale))
        info_size = max(16, int(info_size * scale))
        gap = max(20, int(gap * scale)) if info else 0
        fn, ff = font(BOLD, name_size), font(REG, info_size)
        nw = d.textlength(a.name, font=fn)
        iw = d.textlength(info, font=ff) if info else 0
        total_w = nw + gap + iw
    x0 = max(40, (W - total_w) / 2)
    cy = PH + BAR / 2
    d.text((x0, cy), a.name, font=fn, fill=INK, anchor="lm")
    if info:
        d.text((x0 + nw + gap, cy + 4), info, font=ff, fill=GRAY, anchor="lm")
    return canvas


def build_headturn(a):
    views = a.views
    if not 1 <= len(views) <= 6:
        sys.exit("--views 需要 1–6 张图")
    pw, H, gap = 720, 1280, 4  # 每格 9:16
    W = pw * len(views) + gap * (len(views) - 1)
    canvas = Image.new("RGB", (W, H), (255, 255, 255))
    for i, p in enumerate(views):
        place(canvas, p, (i * (pw + gap), 0, pw, H), (0.5, 0.5))
    if a.ai_label:
        ai_mark(canvas, (0, 0, W, H))
    return canvas


def main():
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter, allow_abbrev=False,
    )
    ap.add_argument("--layout", choices=["card", "headturn"], default="card")
    ap.add_argument("--out", required=True)
    ap.add_argument("--ai-label", action="store_true", help="右下角加半透明 AI生成 标识")
    # card（默认纯图拼合无信息栏；仅在显式传入 --name 时绘制底部信息栏）
    ap.add_argument("--name", help="姓名（可选；传入后才在底部绘制信息栏）")
    ap.add_argument("--type", choices=TYPES.keys(), default="female_m", help="没给身高/三围时的默认值来源")
    ap.add_argument("--ethnicity", default=None, help="族裔（绘制信息栏时默认东亚裔）")
    ap.add_argument("--age", help="如 20岁")
    ap.add_argument("--height", help="如 175cm，优先于 --type 默认值")
    ap.add_argument("--bwh", help="如 74-59-82，优先于 --type 默认值")
    ap.add_argument("--hero")
    ap.add_argument("--head-front"); ap.add_argument("--head-left"); ap.add_argument("--head-right"); ap.add_argument("--head-profile")
    ap.add_argument("--full-front"); ap.add_argument("--full-side"); ap.add_argument("--full-back")
    # headturn
    ap.add_argument("--views", nargs="*", default=[], help="按顺序给出 1–6 张图，如 正面 左3/4 右3/4 侧面")
    a = ap.parse_args()

    _check_allowed_output(a.out)
    if a.layout == "card":
        canvas = build_card(a)
    else:
        canvas = build_headturn(a)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    canvas.save(a.out, quality=95)
    print("已生成：", a.out, canvas.size)


if __name__ == "__main__":
    main()
