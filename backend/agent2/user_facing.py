"""Filter internal LLM-directed guardrails and technical errors before sending events to clients.

Full diagnostics remain stored in SQLite (`store`) and returned to the LLM tool loop so
self-correction, `reconcile_submission_state`, and admin troubleshooting keep complete context.
Only the HTTP client boundary (`routes.py`) sanitizes events delivered to end users.
"""
from __future__ import annotations

import json
import re
from typing import Any

# 内部预检、参数校验与权限拦截码：仅用于引导模型自纠，绝不推送给用户
INTERNAL_TOOL_CODES = frozenset({
    "submission_rejected",
    "submission_needs_confirmation",
    "skill_not_authorized",
    "internal_validation",
})

# 内部准备/记忆/技能/辅助步骤工具：失败由 Agent 自行调整或在回复中自然说明，不直接弹出工具报错框
INTERNAL_STEP_TOOLS = frozenset({
    "remember",
    "load_skill",
    "read_skill_file",
    "use_skill_image",
    "run_skill_script",
    "analyze_image",
    "list_shared_folder",
    "read_table",
})

# 原始 Python 异常前缀（例如 ValueError: ... / RuntimeError: ... / OSError: ...）
_PY_EXCEPTION_PREFIX_RE = re.compile(
    r"^(?P<kind>[A-Z][A-Za-z0-9_]*(?:Error|Exception))\s*:\s*"
)
_BUG_EXCEPTION_KINDS = frozenset({
    "KeyError", "AttributeError", "TypeError", "IndexError",
    "NameError", "UnboundLocalError", "ZeroDivisionError",
})
_HAS_CJK_RE = re.compile(r"[\u4e00-\u9fff]")

# 面向模型自纠、参数约束或暴露内部字段/工具名的提示
_INTERNAL_ERROR_RE = re.compile(
    r"尚未付费提交|尚未提交生图|尚未提交|请勿超量付费|不要追问|不得跳过|不要跳过|不要反复"
    r"|请修正|请保留.{0,12}修正|请按.{0,14}修正|请重新核对|请重试核对|先不要核对|回复一句已收到"
    r"|请向用户询问|问用户哪张|把它的\s*ID\s*填进|请使用对话里出现过的图片\s*ID|不得保存错误偏好"
    r"|不要加载技能|未授权本轮使用该技能|请先抠图（remove_background）|请按模型分批生成"
    r"|自动返修|已达到技能返修上限|技能参考图不能放在|这一轮要用技能参考图|技能套图每张输出"
    r"|带编号的参考图必须保持|遗漏本轮用户明确指定的参考图|参考图\s*ID\s*重复|提示词引用了"
    r"|这一轮指定了人物|返修对象或参考图不匹配|本轮只明确指定了一张参考图|参考图职责预检"
    r"|提交内容与用户要求不一致|提交内容核对未得到有效结果|参考图用途需要用户确认"
    r"|默认生图模型已被用户记忆禁用|所有可用生图模型均已被用户记忆禁用"
    r"|用户明确指定\s+\w+=|用户指定的模型是|用户要求\s*\d+\s*张，本轮已提交"
    r"|参数不是合法的\s*JSON|没有名为\s+.+\s+的工具|一次只能提一个问题"
    r"|images\s*不能为空|一次最多生成|本轮最多生成|最多对照\s*\d+\s*张"
    r"|只能是\s+|仅适用于\s+Seedream|Seedream\s*5\.5\s*仅支持"
    r"|需要要核对的图片|请给出目标比例|颜色\s+.+\s+无法识别|原图已经是这个比例"
    r"|需要服装图片|服装图最多|不是表格，也不是用户上传的表格截图"
    r"|文件不存在或不在技能目录内|不是技能目录里的图片|记忆中的模型与用户"
    r"|\b(?:reference_image_ids|reference_roles|repair_of|aspect_ratio|expand_percent"
    r"|image_ids|remove_background|use_skill_image|generate_image|ask_user|img_[a-zA-Z0-9_]+)\b",
    re.I,
)

_TURN_ERROR_REPLACEMENTS: list[tuple[re.Pattern[str], str]] = [
    (
        re.compile(r"提交前核对(?:仍|连续)未通过"),
        "当前方案未能自动提交，原有素材和要求都已保留，请重试或补充说明。",
    ),
    (
        # 图片工具已实际提交但超时或未返回明确成功结果：后台任务可能仍在处理，不能引导用户重复提交
        re.compile(r"图片工具未返回成功结果"),
        "已有图片任务可能仍在后台处理，请等待结果补回或查看已有任务状态，暂无需重复提交。",
    ),
    (
        re.compile(r"Agent\s*未实际执行本轮图片任务|模型未遵守工具调用约束"),
        "本轮未能正常发起图片任务，请稍后重试。",
    ),
    (
        re.compile(r"未找到本轮执行证据"),
        "当前没有查到正在处理或已完成的任务，请重新说明你的需求。",
    ),
    (
        re.compile(r"模型服务暂不可用"),
        "当前模型服务暂时不可用，请稍后重试。",
    ),
    (
        re.compile(r"Agent\s*模型线路未配置"),
        "Agent 服务暂未配置完成，请联系管理员。",
    ),
    (
        re.compile(r"模型流响应中断|模型返回空内容"),
        "响应意外中断，请重试。",
    ),
]


def sanitize_tool_error(message: Any) -> str:
    """去掉技术性 Python 异常前缀，保留真实运行失败的可读原因；纯英文底层异常转成友好提示。"""
    text = str(message or "").strip()
    if not text:
        return ""
    match = _PY_EXCEPTION_PREFIX_RE.match(text)
    body = text[match.end():].strip() if match else text
    if not body or not _HAS_CJK_RE.search(body):
        return "处理失败，请稍后重试。"
    return body


def is_internal_tool_error(tool: str, result: Any) -> bool:
    """判断失败的工具结果是否属于仅给模型看的内部校验/自纠/策略提示。

    注意：真实的运行期异常（如 RuntimeError: 抠图模型未就绪 / OSError: ...）不属于内部自纠，
    应保留失败卡片并仅去掉技术前缀，让用户看到实际失败原因。
    """
    if not isinstance(result, dict):
        return False
    # 已经交付了真实产物（图片、文件、打包链接）或非步骤工具的真实单张上游失败列表，不算纯内部拦截
    if result.get("images") or result.get("files") or result.get("zip_url"):
        return False
    if tool not in INTERNAL_STEP_TOOLS and result.get("failed"):
        return False
    if result.get("internal") is True or result.get("hidden") is True:
        return True
    if result.get("submitted") is False:
        return True
    if str(result.get("code") or "") in INTERNAL_TOOL_CODES:
        return True
    if result.get("clarification"):
        return True
    if tool in INTERNAL_STEP_TOOLS and (result.get("error") or result.get("failed")):
        return True
    err = str(result.get("error") or "").strip()
    if not err:
        return False
    body = _PY_EXCEPTION_PREFIX_RE.sub("", err).strip()
    return bool(_INTERNAL_ERROR_RE.search(body))


def sanitize_turn_error(message: Any) -> str:
    """将引擎内部护栏或技术异常消息转换为对用户友好的简洁说明。"""
    text = str(message or "").strip()
    if not text:
        return "处理失败，请稍后重试。"
    for pattern, friendly in _TURN_ERROR_REPLACEMENTS:
        if pattern.search(text):
            return friendly
    if _PY_EXCEPTION_PREFIX_RE.match(text) or _INTERNAL_ERROR_RE.search(text) or not _HAS_CJK_RE.search(text):
        return "处理时遇到异常，请稍后重试。"
    return text


# 历史会话或内部回执格式（例如：方案一 [img_xxx]：已生成，返修 0 次，尚未完成检查。 / ...。待确认：背景为绿色）
_INTERNAL_RECEIPT_LINE_RE = re.compile(
    r"^.+?\s*\[img_[a-zA-Z0-9_]+\]\s*[：:]\s*已生成，返修\s*\d+\s*次，.+。(?:待确认：.+)?$"
)


def sanitize_assistant_text(text: Any) -> str:
    """过滤历史或误输出的内部逐图回执文本，转换为简洁的自然语言说明。"""
    if not isinstance(text, str) or not text.strip():
        return text if isinstance(text, str) else ""
    raw_lines = [line.strip() for line in text.splitlines() if line.strip()]
    if not raw_lines:
        return text
    lines: list[str] = []
    for line in raw_lines:
        if _INTERNAL_RECEIPT_LINE_RE.match(line):
            lines.append(line)
        elif lines and "待确认：" in lines[-1]:
            lines[-1] = lines[-1] + " " + line
        else:
            return text
    total = len(lines)
    if any("待确认：" in line for line in lines):
        return f"已为你生成 {total} 张图片，部分细节仍有待确认，请查看上方结果。"
    return f"已为你生成 {total} 张图片，请查看上方结果。"


# 内部步骤工具成功结果中仅供模型/排障使用、无需下发给浏览器的字段（保留 name 等技能名标识）
_INTERNAL_STEP_STRIP_KEYS = frozenset({
    "content", "references", "stdout", "stderr", "queries", "analysis",
    "issues", "original_size", "raw", "nearby", "note", "rows", "preview",
    "entries", "failed", "status", "single_image_only", "comparison_mode",
    "file", "sheets", "表格自身算不通的行", "images",
})

_IMG_ID_RE = re.compile(r"^img_[a-zA-Z0-9_]+$", re.I)


def sanitize_tool_started_args(tool: str, args: Any) -> Any:
    """裁剪 tool.started 下发给浏览器的参数，保留界面展示所需的技能名/数量/比例，不暴露内部路径、提示词或验收问题。"""
    if not isinstance(args, dict):
        return args
    if tool == "generate_image":
        clean: dict[str, Any] = {}
        for key in ("aspect_ratio", "group_type"):
            if key in args:
                clean[key] = args[key]
        if isinstance(args.get("images"), list):
            clean["images"] = [
                {"label": item.get("label") or ""} if isinstance(item, dict) else {}
                for item in args["images"]
            ]
        return clean
    if tool in {"load_skill", "read_skill_file", "run_skill_script"}:
        return {"name": args["name"]} if "name" in args else {}
    if tool == "use_skill_image":
        clean = {"name": args["name"]} if "name" in args else {}
        if isinstance(args.get("paths"), list):
            clean["paths"] = [""] * len(args["paths"])
        return clean
    if tool == "use_shared_images":
        clean = {}
        if "show" in args:
            clean["show"] = args["show"]
        if isinstance(args.get("paths"), list):
            clean["paths"] = [""] * len(args["paths"])
        return clean
    if tool == "analyze_image":
        return {}
    if tool == "read_table":
        src = str(args.get("source") or "").strip()
        return {"source": "上传的表格截图" if _IMG_ID_RE.match(src) else src} if src else {}
    if tool == "find_product_images":
        return {k: args[k] for k in ("sku", "show") if k in args}
    if tool == "special_compose":
        return {k: args[k] for k in ("sku", "name") if k in args}
    if tool == "remember":
        return {k: args[k] for k in ("action", "content") if k in args}
    if tool == "list_shared_folder":
        return {"path": args["path"]} if "path" in args else {}
    if tool == "outpaint_image":
        return {"aspect_ratio": args["aspect_ratio"]} if "aspect_ratio" in args else {}
    return {}


def sanitize_event_for_client(event: dict) -> dict:
    """返回可安全下发给浏览器端的事件副本（不修改数据库或内存中的原始事件）。"""
    if not isinstance(event, dict):
        return event
    ev_type = event.get("type")
    payload = event.get("payload")
    if not isinstance(payload, dict):
        return event

    if ev_type == "tool.started":
        tool = str(payload.get("tool") or "")
        args = payload.get("args")
        clean_args = sanitize_tool_started_args(tool, args)
        if clean_args != args:
            return {**event, "payload": {**payload, "args": clean_args}}
        return event

    if ev_type == "tool.finished":
        tool = str(payload.get("tool") or "")
        result = payload.get("result")
        if not payload.get("ok") and is_internal_tool_error(tool, result):
            clean_payload = {
                "call_id": payload.get("call_id"),
                "tool": tool,
                "ok": False,
                "hidden": True,
                "result": {"hidden": True},
                "duration_ms": payload.get("duration_ms"),
            }
            return {**event, "payload": clean_payload}
        if isinstance(result, dict):
            clean_result = dict(result)
            # 内部步骤工具不向浏览器下发技能全文、脚本原始输出、看图内部验收 JSON 或路径 nearby 提示；保留技能名等基础信息
            if tool in INTERNAL_STEP_TOOLS:
                for key in _INTERNAL_STEP_STRIP_KEYS:
                    if key == "images" and isinstance(clean_result.get("images"), list):
                        # 仅保留带可访问 url 的成品图（如 run_skill_script 拼版结果）；剥离无 url 的内部参考图（如 use_skill_image）
                        public_images = [
                            {k: img[k] for k in ("id", "url", "label") if k in img}
                            for img in clean_result["images"]
                            if isinstance(img, dict) and img.get("url")
                        ]
                        if public_images:
                            clean_result["images"] = public_images
                        else:
                            clean_result.pop("images", None)
                        continue
                    clean_result.pop(key, None)
            elif isinstance(clean_result.get("failed"), list):
                clean_failed = []
                changed_failed = False
                for item in clean_result["failed"]:
                    if isinstance(item, dict) and isinstance(item.get("error"), str):
                        sanitized_err = sanitize_tool_error(item["error"])
                        if sanitized_err != item["error"]:
                            changed_failed = True
                            clean_failed.append({**item, "error": sanitized_err})
                            continue
                    clean_failed.append(item)
                if changed_failed:
                    clean_result["failed"] = clean_failed
            if isinstance(clean_result.get("error"), str):
                clean_result["error"] = sanitize_tool_error(clean_result["error"])
            if clean_result != result:
                return {**event, "payload": {**payload, "result": clean_result}}
        return event

    if ev_type == "turn.failed":
        raw_msg = payload.get("message")
        clean_msg = sanitize_turn_error(raw_msg)
        if clean_msg != raw_msg:
            return {**event, "payload": {**payload, "message": clean_msg}}
        return event

    if ev_type in {"message.delta", "turn.finished"}:
        raw_text = payload.get("text")
        if isinstance(raw_text, str):
            clean_text = sanitize_assistant_text(raw_text)
            if clean_text != raw_text:
                return {**event, "payload": {**payload, "text": clean_text}}
        return event

    return event


def sanitize_events_for_client(events: list[dict]) -> list[dict]:
    return [sanitize_event_for_client(ev) for ev in (events or [])]


def sanitize_sse_chunk(chunk: str) -> str:
    """对 service.sse() 产出的 SSE 文本块做客户端脱敏，保留原有 event 与 seq 结构。"""
    if not isinstance(chunk, str) or "data:" not in chunk:
        return chunk
    lines = chunk.splitlines()
    data_lines = [line[5:].lstrip() for line in lines if line.startswith("data:")]
    if not data_lines:
        return chunk
    try:
        event = json.loads("\n".join(data_lines))
    except ValueError:
        return chunk
    if not isinstance(event, dict):
        return chunk
    sanitized = sanitize_event_for_client(event)
    if sanitized is event:
        return chunk
    return f"event: {sanitized.get('type', '')}\ndata: {json.dumps(sanitized, ensure_ascii=False)}\n\n"
