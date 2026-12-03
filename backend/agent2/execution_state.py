"""Persist execution facts, never binary image caches or model-authored instructions."""
from __future__ import annotations

import json
import re


FIELDS = frozenset({
    "images", "skill_refs", "skill_ref_attempted", "skill_repair_limit",
    "image_parameter_defaults", "outputs", "inspections", "submission_corrections",
    "generated_ids", "execution_attempted", "execution_failed", "execution_succeeded",
    "confirmed_reference_contracts", "submission_rejections",
    "submission_blocked",
    "continuation_required",
    "submission_confirmation", "approved_alternative",
    "workflow_id",
    "tool_outcomes",
    "repair_actions_used", "repair_submissions",
})


def snapshot(state: dict) -> dict:
    result = {key: state[key] for key in FIELDS if key in state}
    result["skill_reference_generations"] = [
        [list(ids), count] for ids, count in state.get("skill_reference_generations", {}).items()]
    return json.loads(json.dumps(result, ensure_ascii=False))


def restore(saved: dict) -> dict:
    result = {key: saved[key] for key in FIELDS if key in saved}
    result["skill_reference_generations"] = {
        tuple(ids): count for ids, count in saved.get("skill_reference_generations", [])}
    return result


def conversation_requirements(events: list[dict], turn_id: str) -> list[dict]:
    """User-only history, including every clarification, bounded at this turn."""
    result = []
    started = False
    pending_question = ""
    for event in events:
        if event.get("turn_id") == turn_id:
            started = True
        elif started:
            break
        if event.get("type") == "input.required":
            pending_question = str((event.get("payload") or {}).get("question") or "")
        if event.get("type") in {"turn.started", "input.answered"}:
            payload = event.get("payload") or {}
            text = str(payload.get("text") or payload.get("answer") or "")
            if text:
                result.append({"turn_id": event.get("turn_id"), "text": text,
                               **({"answered_question": pending_question} if event.get("type") == "input.answered" and pending_question else {})})
            pending_question = ""
        if event.get("turn_id") == turn_id and event.get("type") in {"turn.finished", "turn.failed"}:
            break
    return result


def scoped_requirements(history: list[dict], action_codes: set[str]) -> list[dict]:
    """Do not turn an explicitly numbered action amendment into a batch rule."""
    if not action_codes:
        return history
    result = []
    for entry in history:
        parts = []
        scope = set(re.findall(r"(?<!\d)\d{4}(?!\d)", entry.get("answered_question") or ""))
        for clause in re.split(r"([。；;\n]|[，,])", entry["text"]):
            if clause in {"。", "；", ";", "\n"}:
                scope = set()
                continue
            if clause in {"，", ",", ""}:
                continue
            codes = set(re.findall(r"(?<!\d)\d{4}(?!\d)", clause))
            if codes:
                scope = codes
            if not scope or scope & action_codes:
                parts.append(clause)
        if parts:
            result.append({**entry, "text": "；".join(parts)})
    return result


_CN_DIGITS = {"零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5,
              "六": 6, "七": 7, "八": 8, "九": 9, "十": 10}
_REPAIR_COUNT_RE = re.compile(r"返修\s*([0-9]+|[零一二两三四五六七八九十])\s*次")
_GLOBAL_NO_DELIVERY_RE = re.compile(
    r"全部失败|均未交付|均没有交付|全部未交付|一张都没(?:有)?(?:生成|交付)|没有生成任何图片"
)
_LOCAL_NO_DELIVERY_RE = re.compile(r"(?<!没有)(?<!无)(?:没有交付|未交付|未能交付)")
_PARTIAL_DELIVERY_RE = re.compile(r"已(?:为你)?生成\s*\d+\s*张|成功\s*\d+\s*张|交付(?:了)?\s*\d+\s*张|其余|另外|其中")
_FALSE_ALL_PASS_RE = re.compile(
    r"全部(?:检查)?(?:已)?通过|全部符合|均(?:已)?通过(?:检查|验收)|都(?:已)?(?:检查)?通过|无任何偏差|没有发现任何问题"
)


def _parse_small_int(token: str) -> int | None:
    if token.isdigit():
        return int(token)
    return _CN_DIGITS.get(token)


def _output_summary_records(state: dict) -> list[dict]:
    """Collect per-root-output version/repair/inspection facts when outputs were actually inspected or repaired."""
    outputs = state.get("outputs") or {}
    inspections = state.get("inspections") or {}
    if not outputs:
        return []
    has_output_inspection = any(vid in inspections for vid in outputs)
    has_repair = any(bool(v.get("repair_of")) for v in outputs.values())
    if not has_output_inspection and not has_repair:
        return []
    records = []
    for rid, output in outputs.items():
        if output.get("repair_of"):
            continue
        versions = [(vid, value) for vid, value in outputs.items()
                    if vid == rid or value.get("root_id") == rid]
        latest_id, _ = versions[-1]
        check = inspections.get(latest_id) or {}
        records.append({
            "root_id": rid,
            "latest_id": latest_id,
            "label": str(output.get("label") or "").strip(),
            "repairs": len(versions) - 1,
            "check": check,
        })
    return records


def output_facts(state: dict) -> str:
    """Internal stable-ID receipt (for diagnostics/grounding, never shown directly to end users)."""
    records = _output_summary_records(state)
    if not records:
        return ""
    lines = []
    for rec in records:
        check = rec["check"]
        status = {"pass": "检查未发现明确偏差", "fail": "检查发现待确认偏差",
                  "uncertain": "检查无法确定"}.get(check.get("status"), "尚未完成检查")
        size = check.get("original_size")
        dimensions = f"，原图 {size['width']}x{size['height']}" if size else ""
        details = "；".join(str(issue["evidence"])[:120] for issue in check.get("issues", [])[:3])
        lines.append(f"{rec['label'] or rec['root_id']} [{rec['latest_id']}]：已生成，返修 {rec['repairs']} 次，{status}{dimensions}。"
                     + (f"待确认：{details}" if details and check.get("status") == "fail" else ""))
    return "\n".join(lines)


def contradicts_output_facts(text: str, state: dict) -> bool:
    """Return True when the model's final reply contradicts actual inspected/repaired output facts."""
    records = _output_summary_records(state)
    if not records or not text:
        return False
    if _GLOBAL_NO_DELIVERY_RE.search(text):
        return True
    if _LOCAL_NO_DELIVERY_RE.search(text) and not _PARTIAL_DELIVERY_RE.search(text):
        return True
    has_fail = any(rec["check"].get("status") == "fail" for rec in records)
    if has_fail and _FALSE_ALL_PASS_RE.search(text):
        return True
    actual_counts = {rec["repairs"] for rec in records} | {sum(rec["repairs"] for rec in records)}
    for match in _REPAIR_COUNT_RE.finditer(text):
        claimed = _parse_small_int(match.group(1))
        if claimed is not None and claimed not in actual_counts:
            return True
    return False


def user_facing_output_summary(state: dict) -> str:
    """Natural, user-facing fallback summary without internal IDs or raw inspection receipts."""
    records = _output_summary_records(state)
    if not records:
        return ""
    total = len(records)
    repaired = sum(1 for rec in records if rec["repairs"] > 0)
    failed_labels = [rec["label"] for rec in records if rec["check"].get("status") == "fail"]
    if failed_labels:
        named = [lbl for lbl in failed_labels if lbl and not lbl.startswith("img_")]
        if named:
            return f"已为你生成 {total} 张图片，其中「{'、'.join(named[:3])}」仍有细节需要确认，请查看上方结果并告诉我是否继续调整。"
        return f"已为你生成 {total} 张图片，部分细节仍有待确认，请查看上方结果并告诉我是否继续调整。"
    if repaired:
        return f"已为你生成 {total} 张图片，并已完成细节优化，请查看上方结果。"
    return f"已为你生成 {total} 张图片，请查看上方结果。"
