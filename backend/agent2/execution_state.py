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


def output_facts(state: dict) -> str:
    """A stable-ID receipt, not an LLM's recollection of 'the third image'."""
    outputs = state.get("outputs") or {}
    if not outputs or not state.get("inspections"):
        return ""
    lines = []
    for rid, output in outputs.items():
        if output.get("repair_of"):
            continue
        versions = [(vid, value) for vid, value in outputs.items()
                    if vid == rid or value.get("root_id") == rid]
        latest_id, _ = versions[-1]
        check = (state.get("inspections") or {}).get(latest_id) or {}
        status = {"pass": "检查未发现明确偏差", "fail": "检查发现待确认偏差",
                  "uncertain": "检查无法确定"}.get(check.get("status"), "尚未完成检查")
        size = check.get("original_size")
        dimensions = f"，原图 {size['width']}x{size['height']}" if size else ""
        details = "；".join(str(issue["evidence"])[:120] for issue in check.get("issues", [])[:3])
        lines.append(f"{output.get('label') or rid} [{latest_id}]：已生成，返修 {len(versions) - 1} 次，{status}{dimensions}。"
                     + (f"待确认：{details}" if details and check.get("status") == "fail" else ""))
    return "\n".join(lines)
