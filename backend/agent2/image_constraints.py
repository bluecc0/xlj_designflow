"""Resolve explicit image constraints without letting tool retries reset them."""
from __future__ import annotations

import re


def turn_inputs(events: list[dict], turn_id: str) -> list[dict]:
    return [event["payload"] for event in events
            if event["turn_id"] == turn_id and event["type"] in {"turn.started", "input.answered"}]


_MODEL_PATTERNS = [
    (r"nano[\s-]*banana[\s-]*(?:pro?(?![a-z]))?|香蕉(?:\s*pro)?", "nano-banana-pro"),
    (r"nano[\s-]*banana[\s-]*3(?![0-9.])|香蕉[\s-]*3(?![0-9.])", "nano-banana-3"),
    (r"nano[\s-]*banana[\s-]*2\.1(?![0-9.])", "nano-banana-2.1"),
    (r"gpt[\s-]*image[\s-]*2\.6(?![0-9.])", "gpt-image-2.6"),
    (r"gpt[\s-]*image[\s-]*2\.5(?![0-9.])", "gpt-image-2.5"),
    (r"gpt[\s-]*image[\s-]*2(?:\.0)?(?![0-9.])", "gpt-image-2"),
    (r"seedream(?:[\s-]*5\.5)?(?![a-z0-9])|即梦", "seedream-5-5"),
]
_NEGATIVE_MODEL_RE = re.compile(r"不要|不用|别用|不使用|不选|不支持|禁止|禁用|避免|instead of|do not|don't|never", re.I)
_PREFERENCE_MODEL_RE = re.compile(
    r"优先|默认|总是|一直|统一|固定|全都?用|都用|只用|偏好|习惯|常用|首选|主用|以后.{0,8}用|"
    r"(?:^|[，。；;\s])(?:生图|出图|画图|模型).{0,4}(?:用|使用|选)|prefer|default|always\s+use",
    re.I,
)
_GENERIC_IMAGE_CLAUSE_RE = re.compile(r"(?:生图|出图|画图|生成图片|作图|制图)(?:时|的时候)?")
_CONDITIONAL_MODEL_RE = re.compile(
    r"(?:如果|若是|要是|假如|仅在|只在|除非|遇到)"
    r"|(?:当|需要|做|画|拍|生成|处理).{1,16}(?:时|的时候|场景|情况|的话)"
    r"|针对.{1,12}(?:场景|图|海报)"
    r"|\b(?:when|if|unless|only\s+for)\b",
    re.I,
)


def _is_conditional_memory(content: str) -> bool:
    stripped = _GENERIC_IMAGE_CLAUSE_RE.sub("", content)
    return bool(_CONDITIONAL_MODEL_RE.search(stripped))


def _extract_clause_models(part: str) -> set[str]:
    models: set[str] = set()
    for pattern, model in _MODEL_PATTERNS:
        if re.search(pattern, part, re.I):
            models.add(model)
    if (models & {"nano-banana-3", "nano-banana-2.1"}) and (
        re.search(_MODEL_PATTERNS[1][0], part, re.I) or re.search(_MODEL_PATTERNS[2][0], part, re.I)
    ):
        # The generic Banana alias must not shadow its numbered variant.
        if not re.search(r"(?:banana|香蕉)[\s-]*pro?(?![a-z])", part, re.I):
            models.discard("nano-banana-pro")
    return models


def explicit_models(text: str) -> set[str]:
    # Ignore negative examples rather than turning "不要 Nano Banana" into a selection.
    parts = re.split(r"[，。；;\n]", text)
    models: set[str] = set()
    for part in parts:
        if _NEGATIVE_MODEL_RE.search(part):
            continue
        models.update(_extract_clause_models(part))
    return models


def memory_model_preferences(entries: list[dict]) -> tuple[str | None, set[str]]:
    """从用户记忆条目中解析全局优先/默认模型与全局禁用模型；带场景条件的规则留给模型按语境判断。"""
    preferred: str | None = None
    forbidden: set[str] = set()
    ordered = sorted(
        (e for e in (entries or []) if isinstance(e, dict)),
        key=lambda e: (float(e.get("updated_at") or e.get("created_at") or 0), float(e.get("created_at") or 0)),
    )
    for entry in ordered:
        if entry.get("kind") == "fact":
            continue
        content = str(entry.get("content") or "").strip()
        if not content:
            continue
        # 带场景条件的记忆（无论正向偏好还是负向禁用）都不应扩大为全局规则
        if _is_conditional_memory(content):
            continue
        parts = re.split(r"[，。；;\n]", content)
        neg_models: set[str] = set()
        for part in parts:
            if _NEGATIVE_MODEL_RE.search(part):
                neg_models.update(_extract_clause_models(part))
        if neg_models:
            forbidden.update(neg_models)
            if preferred in neg_models:
                preferred = None
        pos_models = explicit_models(content)
        if len(pos_models) != 1:
            continue
        if not _PREFERENCE_MODEL_RE.search(content):
            continue
        chosen = next(iter(pos_models))
        preferred = chosen
        forbidden.discard(chosen)
    return preferred, forbidden


def numbered_references(text: str, uploads: list[dict]) -> set[str]:
    numbers = {"一": 1, "二": 2, "三": 3, "四": 4, "五": 5,
               "六": 6, "七": 7, "八": 8, "九": 9, "十": 10}
    result: set[str] = set()
    for match in re.finditer(r"(?:参考图|图片|图|@)\s*([1-9][0-9]*|[一二三四五六七八九十])(?![0-9])", text):
        value = match.group(1)
        index = (int(value) if value.isdigit() else numbers[value]) - 1
        if index < len(uploads):
            result.add(uploads[index]["id"])
    return result


def reference_order_error(inputs: list[dict], ids: list[str], prompt: str) -> bool:
    """Do not silently reorder files after a numbered prompt has been written."""
    if not re.search(r"(?:@\s*(?:图片|图)?|参考图|图片|图|reference\s*(?:image\s*)?)\s*[1-9]", prompt, re.I):
        return False
    uploads = [u["id"] for p in inputs for u in p.get("uploads", []) if u.get("kind") != "table"]
    uploads = list(dict.fromkeys(uploads))
    if not uploads:
        return False
    expected = [rid for rid in uploads if rid in ids]
    expected += [rid for rid in ids if rid not in uploads]
    return ids != expected


def bind_upload_numbers(prompt: str, ids: list[str], inputs: list[dict]) -> str:
    """Replace user upload aliases with their actual per-image send positions."""
    uploads = [u['id'] for p in inputs for u in p.get('uploads', []) if u.get('kind') != 'table']
    if not uploads:
        return prompt
    def replace(match):
        index = int(match.group(1)) - 1
        if index >= len(uploads) or uploads[index] not in ids:
            raise ValueError('提示词引用了未发送的用户图片，请修正参考列表和编号后重试')
        return '参考图' + str(ids.index(uploads[index]) + 1)
    return re.sub(r'(?:@\s*(?:图片|图)?|图片)\s*([1-9][0-9]*)(?![0-9])', replace, prompt)


def requested_image_count(text: str) -> int | None:
    # Per-group quantities are not total budgets; do not guess a group count.
    matches = []
    for match in re.finditer(r"(?:生成|制作|出图|输出|出)\s*([1-9][0-9]*|[一二三四五六七八九十两])\s*张", text):
        if re.search(r"(?:分别|各|每(?:组|款|版|人|套|种|个))\s*(?:都|再|要|各)?\s*$", text[:match.start()]):
            continue
        matches.append(match.group(1))
    if not matches:
        return None
    value = matches[-1]
    return int(value) if value.isdigit() else {"一": 1, "二": 2, "两": 2, "三": 3, "四": 4,
        "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10}[value]


def explicit_reference_roles(text: str, index: int) -> list[str]:
    """Extract direct assignments without asking a model to renumber images."""
    pattern = rf"(?:图片|参考图|图)\s*{index}(?![0-9])\s*(?:是|作|作为|用作|只参考)\s*([^，。；;\n@]{{1,60}})"
    return list(dict.fromkeys(match.strip() for match in re.findall(pattern, text)))


def explicit_output_parameters(inputs):
    """Only enforce one positive value per turn message; comparisons remain per-image."""
    result = {}
    for payload in inputs:
        text = str(payload.get("text") or payload.get("answer") or "")
        clauses = [part for part in re.split(r"[，。；;\n]", text)
                   if not re.search(r"不要|不用|别用|不使用|instead of|do not|don't", part, re.I)]
        positive = "，".join(clauses)
        for key, pattern in [("resolution", r"(?<![a-zA-Z0-9_.])([1-9][0-9]*(?:\.[0-9]+)?)\s*[kK](?![a-zA-Z0-9_])"),
                             ("aspect_ratio", r"(?<!\d)(\d{1,2})\s*[:：]\s*(\d{1,2})(?!\d)")]:
            matches = re.findall(pattern, positive)
            values = {value.upper().replace(" ", "") + "K" if isinstance(value, str)
                      else ":".join(value) for value in matches}
            if values:
                result[key] = next(iter(values)) if len(values) == 1 else None
    return result
