"""引擎适配层的默认实现：自写的工具调用循环（方案 D1 兜底路线）。

复用 model_routing 的线路、代理与失败切换；和 routed_chat_stream 不同，
这里接受"只有工具调用、没有文字"的响应。任何引擎都只通过 emit 产出标准事件，
工具一律交给工具层执行。
"""
from __future__ import annotations

import asyncio
import json
import logging
import re
import time
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Awaitable, Callable, Protocol

import httpx

from ..model_routing import (
    ModelRoutingError,
    RouteHTTPError,
    _check_response_error,
    _client_options,
    _headers,
    _payload,
    chat_completions_endpoint,
    get_model_routes,
    route_failed,
    route_succeeded,
)
from .image_constraints import requested_image_count
from .execution_state import contradicts_output_facts, user_facing_output_summary
from .request_intent import diagnostic_request
from .repair_policy import current_request, explicit_repair

logger = logging.getLogger(__name__)

Emit = Callable[[str, dict], Awaitable[None]]

# 模型没调用任何工具却在编结果（线上出现过："好的，正在为你生成……已生成……"，实际什么都没做）。
# 只认两种信号，避免误伤"之前生成的图在上方卡片里"这类正常回答：
# 1. 说了"正在为你生成/处理"这种出图前的开场白，却没有调用工具；
# 2. 对话里从来没有出过图，却声称"已生成"。
_ANNOUNCES_WORK = re.compile(r"正在(为你|帮你|给你)?(生成|制作|绘制|画|处理|抠|放大|扩|拆|转|换|合成)")
_CLAIMS_DONE = re.compile(r"(已经?|已为你|已帮你)(生成|做好|画好|完成|抠|放大|扩|拆|转成|换成|换好|铺|放入|放到|处理)|(生成|做|画|处理)好了")
FAKE_DONE_NOTE = ("系统检查：这一轮你没有调用任何工具，回复里却像是刚完成或正在执行出图、处理图片的操作。"
                  "如果用户这一轮需要出图或处理图片，现在调用对应工具；如果用户只是在问之前的结果，就如实说明结果在对话里的哪张卡片上，"
                  "不要说这一轮完成了新的操作，也不要重新生成。")


def _has_prior_results(messages: list[dict]) -> bool:
    """对话里之前是否已有图片或文件结果（工具返回过图片 ID，或后台补回过结果）。"""
    for m in messages:
        content = str(m.get("content") or "")
        if m.get("role") == "tool" and "img_" in content:
            return True
        if m.get("role") == "user" and "已在后台补回" in content:
            return True
    return False


def _looks_fake_done(text: str, messages: list[dict]) -> bool:
    if _ANNOUNCES_WORK.search(text):
        return True
    return bool(_CLAIMS_DONE.search(text)) and not _has_prior_results(messages)


_IMAGE_EXECUTORS = {"generate_image", "outfit_change", "special_compose", "upscale_image",
                    "remove_background", "outpaint_image", "vectorize_image", "split_layers", "fill_background"}


def pre_submission_result(result: dict) -> bool:
    # A successful or partially delivered call is never safe to resubmit.
    return (not (result.get("images") or result.get("files") or result.get("failed") or result.get("zip_url"))
            and bool(result.get("clarification") or (
                result.get("submitted") is False and result.get("code") in {
                    "submission_rejected", "submission_needs_confirmation"})))


def _submission_stop_message(generated_ids: set[str], execution_attempted: bool) -> str:
    if generated_ids:
        return (f"本轮已生成 {len(generated_ids)} 张图片，后续请求未能提交；已有结果已保留，"
                "请查看已有结果，避免重复提交整批任务。")
    if execution_attempted:
        return "本轮已有图片处理记录，后续请求未能提交；请先核对已有任务状态，避免重复提交。"
    return "提交前核对仍未通过，图片任务尚未提交；已保留材料和参数，请稍后续接，无需重新上传。"


def reconcile_submission_state(state: dict, events: list[dict], turn_id: str) -> None:
    """Repair old preflight-only checkpoints, never infer nonpayment from missing outputs."""
    if state.get("images") or state.get("generated_ids") or state.get("outputs"):
        return
    calls, results = set(), {}
    for event in events:
        if event.get("turn_id") != turn_id:
            continue
        if event.get("type") == "artifact.created":
            return
        payload = event.get("payload") or {}
        if payload.get("tool") not in _IMAGE_EXECUTORS:
            continue
        if event.get("type") == "tool.started":
            calls.add(payload.get("call_id"))
        elif event.get("type") == "tool.finished":
            results[payload.get("call_id")] = payload.get("result") or {}
    if calls and calls == results.keys() and all(pre_submission_result(r) for r in results.values()):
        state.update(execution_attempted=False, execution_failed=False, execution_succeeded=False,
                     submission_blocked=True)


_IMAGE_ACTION = re.compile(r"返修|重做|生图|出图|输出图片|生成.{0,30}(?:图|海报|lookbook)|去除.{0,20}人物|"
                           r"(?:做|画|绘制|制作|设计).{0,20}(?:海报|图片|主图|详情页|插画|lookbook|模卡|徽章|logo)|"
                           r"(?:调整|修改|替换|更换|去掉|删除|移除|换成).{0,40}(?:图|人物|背景|场景|光影|色彩|服装)|"
                           r"(?:图|人物|背景|场景).{0,40}(?:调整为|换成|替换|去除)|抠图|扩图|放大.{0,10}图", re.I)
_LOOKUP_ONLY = re.compile(r"(?:不要|不用|别|无需|不必)[^，,。；;\n]{0,8}(?:生成|生图|出图|重做)|"
                          r"多少钱|怎么收费|费用(?:是多少|怎么算)|额度(?:够|还剩|剩余)|"
                          r"我的图呢|图在哪|哪里下载|是否完成|做好了吗|之前是不是|怎么(?:使用|操作|生图|出图)")
_READ_ONLY_REQUEST = re.compile(r"只(?:要|写|看|给).{0,8}(?:提示词|文案)|先别做|取消.{0,8}(?:生图|任务)|停止生成|"
                                r"^\s*(?:我|等我|我来|我会).{0,5}(?:上传|补图|补充)|"
                                r"^\s*(?:保留当前结果[，,]?\s*)?(?:不要返修|不返修|不重做)[。！!\s]*$")


def _no_new_image_work(request: str) -> bool:
    return bool(_LOOKUP_ONLY.search(request) or _READ_ONLY_REQUEST.search(request) or diagnostic_request(request))


_NEW_WORK_CLAIM = re.compile(r"(?:正在|现在|开始|我会|马上|这就|已按|已将|已去除|已调整|已生成|已完成)[^。；;\n]{0,50}"
                             r"(?:生成|出图|生图|处理|调整|去除|补全|替换|完成)|已去除|已调整")
_HONEST_STOP = re.compile(r"不能|无法|做不到|不支持|失败|没能|未能|没有.{0,8}(?:生成|执行)|请.{0,12}(?:上传|补充|确认)|需要.{0,12}(?:上传|确认)")
_IMAGE_WORK_CLAIM = re.compile(
    r"(?:正在|现在|开始|我会|马上|这就|已经?|已为你|已帮你)[^。；;\n]{0,35}"
    r"(?:生图|出图|抠图|扩图|(?:生成|绘制|制作|放大|修改|替换)[^。；;\n]{0,20}(?:图片|图像|海报|插画|模卡))|"
    r"(?:图片|图像|海报|插画|模卡)[^。；;\n]{0,15}(?:已生成|已完成|生成好了|做好了)", re.I)


def record_tool_outcome(state: dict, name: str, ok: bool, result: dict | None = None) -> None:
    """Execution receipts are generic; image submission facts remain separate."""
    outcomes = state.setdefault('tool_outcomes', {})
    previous = outcomes.get(name) or {}
    result = result if isinstance(result, dict) else {}
    outcomes[name] = {'succeeded': bool(previous.get('succeeded') or ok),
                      'failed': bool(previous.get('failed') or not ok),
                      'images': bool(previous.get('images') or (ok and result.get('images')))}


def restore_tool_outcomes(state: dict, events: list[dict], turn_id: str) -> None:
    for event in events:
        if event.get('turn_id') != turn_id or event.get('type') != 'tool.finished':
            continue
        payload = event.get('payload') or {}
        if payload.get('tool') and isinstance(payload.get('ok'), bool):
            record_tool_outcome(state, payload['tool'], payload['ok'], payload.get('result'))


def _needs_execution(text: str) -> bool:
    return bool(_IMAGE_ACTION.search(text) or requested_image_count(text)
                or re.search(r'(?:继续|重新|接着)生成(?:吧|一下|[。！!\s]|$)', text)) and not _no_new_image_work(text)


def _unsupported_work_claim(text: str, request: str, messages: list[dict],
                            outcomes: dict | None = None) -> bool:
    # A status lookup never authorizes a new paid generation.
    if _no_new_image_work(request):
        return False
    receipts = list((outcomes or {}).values())
    image_work = _needs_execution(request) or (bool(_IMAGE_WORK_CLAIM.search(text))
                                             and not any(value.get('images') for value in receipts))
    if not image_work and any(value.get('succeeded') for value in receipts):
        return False
    # A quality caveat is not a refusal to execute an otherwise authorized task.
    stop_text = re.sub(r"(?:不能|无法|不敢)(?:完全|绝对)?保证[^。；;\n]*", "", text)
    invented_receipt = re.search(r'(?:平台|系统|服务商).{0,12}(?:拦截|拒绝)|'
                                r'(?:本次|这次|本轮).{0,10}(?:只返回|返回了|生成了)\s*[一二三四五六七八九十\d]+\s*张', text)
    if _HONEST_STOP.search(stop_text) and not _NEW_WORK_CLAIM.search(text) and not invented_receipt:
        return False
    return _needs_execution(request) or bool(_NEW_WORK_CLAIM.search(text)) or _looks_fake_done(text, messages)
_OVERFLOW_HINTS = ("context_length", "context length", "maximum context", "too many tokens",
                   "prompt is too long", "input is too long", "context window")


# 用户主动停止的轮次：工具据此区分"用户停止"和"服务重启"，后者要保留任务以便恢复
user_cancelled: set[str] = set()


class ContextOverflow(Exception):
    """上游明确报上下文超限：换线路也没用，交给引擎压缩后重试。"""


# ── 模型客户端 ────────────────────────────────────────────────────────────────

@dataclass
class ModelStep:
    text: str = ""
    tool_calls: list[dict] = field(default_factory=list)
    route: dict = field(default_factory=dict)
    usage: dict = field(default_factory=dict)


class ModelClient(Protocol):
    def stream(self, messages: list[dict], tools: list[dict]) -> AsyncIterator[tuple[str, Any]]:
        """产出 ("text", delta) / ("reset", None) / ("step", ModelStep)。"""


class RoutedModelClient:
    """按 agent_llm 的线路顺序尝试；中途失败时发 reset，前端清掉已显示的半段文字。"""

    def __init__(self, purpose: str = "agent_llm", timeout: float = 90):
        self.purpose = purpose
        self.timeout = timeout
        self.require_tool_once = False

    async def stream(self, messages: list[dict], tools: list[dict]) -> AsyncIterator[tuple[str, Any]]:
        from ..model_routing import get_usage_user
        from ..usage_quota import QuotaExceededError, check_user_quota, is_user_quota_exceeded

        errors: list[str] = []
        routes = get_model_routes(self.purpose)
        uid = get_usage_user()
        if not routes:
            if uid and is_user_quota_exceeded(uid):
                try:
                    check_user_quota(uid, action="Agent 对话", allow_free_route=False)
                except QuotaExceededError as exc:
                    raise ModelRoutingError(exc.message) from exc
            raise ModelRoutingError("Agent 模型线路未配置")
        down: set[str] = set()
        quota_blocked_paid = False
        for route in routes:
            if route.provider in down:
                continue
            if route.provider != "sub2api" and uid and is_user_quota_exceeded(uid):
                quota_blocked_paid = True
                errors.append(f"{route.provider}/{route.model}: 今日付费额度已达上限，已跳过付费兜底")
                continue
            emitted = False
            text_parts: list[str] = []
            calls: dict[int, dict] = {}
            finished = False
            usage_data: dict | None = None
            try:
                body = _payload(route, {"messages": messages, "tools": tools, "temperature": 0.4}, stream=True)
                if self.require_tool_once and tools:
                    body["tool_choice"] = "required"
                async with httpx.AsyncClient(**_client_options(route, self.timeout)) as client:
                    async with client.stream("POST", chat_completions_endpoint(route.base_url),
                                             headers=_headers(route), json=body) as response:
                        if response.status_code != 200:
                            detail = (await response.aread()).decode("utf-8", "ignore")[:500]
                            if any(h in detail.lower() for h in _OVERFLOW_HINTS):
                                raise ContextOverflow(detail)
                            raise RouteHTTPError(response.status_code)
                        async for line in response.aiter_lines():
                            if not line.startswith("data:"):
                                continue
                            raw = line[5:].strip()
                            if not raw:
                                continue
                            if raw == "[DONE]":
                                finished = True
                                break
                            chunk = json.loads(raw)
                            # 顶层 error 或 finish_reason=error 都是失败：丢弃本线路的文字和工具调用，换下一条
                            _check_response_error(chunk)
                            if isinstance(chunk.get("usage"), dict):
                                usage_data = chunk["usage"]
                            for choice in chunk.get("choices") or []:
                                delta = choice.get("delta") or choice.get("message") or {}
                                content = delta.get("content")
                                if content:
                                    text_parts.append(content)
                                    emitted = True
                                    yield ("text", content)
                                for tc in delta.get("tool_calls") or []:
                                    slot = calls.setdefault(int(tc.get("index", 0)), {"id": "", "name": "", "arguments": ""})
                                    if tc.get("id"):
                                        slot["id"] = tc["id"]
                                    fn = tc.get("function") or {}
                                    if fn.get("name"):
                                        slot["name"] += fn["name"]
                                    if fn.get("arguments"):
                                        slot["arguments"] += fn["arguments"]
                                if choice.get("finish_reason"):
                                    finished = True
                if not finished:
                    raise ModelRoutingError("模型流响应中断")
                if not text_parts and not calls:
                    raise ModelRoutingError("模型返回空内容")
                tool_calls = [
                    {"id": c["id"] or f"call_{i}", "name": c["name"], "arguments": c["arguments"]}
                    for i, c in sorted(calls.items())
                ]
                if self.require_tool_once and tools and not tool_calls:
                    raise ModelRoutingError("模型未遵守工具调用约束：只返回文字，未实际执行")
                route_succeeded(route)
                self.require_tool_once = False
                full_text = "".join(text_parts)
                if isinstance(usage_data, dict):
                    in_tok = int(usage_data.get("prompt_tokens") or usage_data.get("input_tokens") or 0)
                    out_tok = int(usage_data.get("completion_tokens") or usage_data.get("output_tokens") or 0)
                    tot_tok = int(usage_data.get("total_tokens") or (in_tok + out_tok))
                    step_usage = {
                        "input_tokens": in_tok,
                        "output_tokens": out_tok,
                        "total_tokens": tot_tok,
                        "cost": usage_data.get("cost"),
                        "usage_source": "upstream",
                    }
                else:
                    from .context import estimate_tokens
                    in_tok = estimate_tokens(messages)
                    out_chars = len(full_text) + sum(len(c["name"]) + len(c["arguments"]) for c in tool_calls)
                    out_tok = max(1, out_chars // 3)
                    step_usage = {
                        "input_tokens": in_tok,
                        "output_tokens": out_tok,
                        "total_tokens": in_tok + out_tok,
                        "usage_source": "estimated",
                    }
                yield ("step", ModelStep(text=full_text, tool_calls=tool_calls,
                                         route={"provider": route.provider, "model": route.model},
                                         usage=step_usage))
                return
            except (httpx.HTTPError, ValueError, ModelRoutingError) as exc:
                reason = str(exc) if isinstance(exc, ModelRoutingError) else type(exc).__name__
                errors.append(f"{route.provider}/{route.model}: {reason}")
                if route_failed(route, exc):
                    down.add(route.provider)
                logger.warning("[agent2] %s route %s model=%s failed (%s)", self.purpose, route.provider, route.model, reason)
                if emitted:
                    yield ("reset", None)
        if quota_blocked_paid and uid:
            try:
                check_user_quota(uid, action="Agent 对话", allow_free_route=False)
            except QuotaExceededError as exc:
                raise ModelRoutingError(exc.message) from exc
        raise ModelRoutingError("模型服务暂不可用（" + "；".join(errors) + "）")


# ── 工具 ──────────────────────────────────────────────────────────────────────

@dataclass
class Tool:
    name: str
    description: str
    parameters: dict
    handler: Callable[["ToolContext", dict], Awaitable[dict]]
    suspends: bool = False  # True：调用后挂起轮次，等待用户回答

    def spec(self) -> dict:
        return {"type": "function", "function": {"name": self.name, "description": self.description,
                                                  "parameters": self.parameters}}


@dataclass
class ToolContext:
    user: dict
    session_id: str
    turn_id: str
    call_id: str
    emit: Emit
    state: dict  # 轮次内共享的计数等
    publish: Callable[[dict], Awaitable[None]] | None = None  # 推送已落库的事件（和数据同一事务写入的）


@dataclass
class TurnResult:
    status: str  # done / waiting_user
    messages: list[dict]
    text: str = ""
    pending: dict | None = None  # waiting_user 时：{"call_id", "question", ...}


async def _run_tool(tool: Tool | None, name: str, call: dict, ctx_base: dict, emit: Emit) -> str:
    call_id = call["id"]
    try:
        args = json.loads(call.get("arguments") or "{}")
        if not isinstance(args, dict):
            raise ValueError
    except ValueError:
        return json.dumps({"error": "参数不是合法的 JSON 对象，请修正后重试"}, ensure_ascii=False)
    if tool is None:
        return json.dumps({"error": f"没有名为 {name} 的工具"}, ensure_ascii=False)
    await emit("tool.started", {"call_id": call_id, "tool": name, "args": args})
    started = time.monotonic()
    ctx = ToolContext(call_id=call_id, emit=emit, **ctx_base)
    try:
        from .skill_policy import SKILL_TOOLS, rejection
        denied = rejection(str(ctx.user['id']), ctx.state, str(args.get('name') or ''), tool=name) if name in SKILL_TOOLS else None
        result = denied if denied is not None else await tool.handler(ctx, args)
        ok = not (isinstance(result, dict) and result.get("error"))
    except Exception as exc:  # 工具内部错误转成模型能据此行动的提示
        logger.exception("[agent2] tool %s failed", name)
        result, ok = {"error": f"{type(exc).__name__}: {exc}"}, False
    duration_ms = int((time.monotonic() - started) * 1000)
    record_tool_outcome(ctx.state, name, ok, result if isinstance(result, dict) else None)
    await emit("tool.finished", {"call_id": call_id, "tool": name, "ok": ok, "result": result,
                                 "duration_ms": duration_ms})
    return json.dumps(result, ensure_ascii=False)


async def run_loop(
    *,
    model: ModelClient,
    tools: dict[str, Tool],
    messages: list[dict],
    emit: Emit,
    ctx_base: dict,
    prepare: Callable[[list[dict], bool], Awaitable[list[dict]]] | None = None,
    checkpoint: Callable[[list[dict]], None] | None = None,
) -> TurnResult:
    """执行到模型不再调用工具，或遇到需要用户回答的工具为止。

    prepare(messages, force) 返回这一步实际发给模型的消息（裁剪、压缩后的视图），
    messages 本身始终是完整历史。checkpoint(messages) 在每步工具结果写回后调用，用于逐步持久化。
    """
    final_text = ""
    corrected = False
    state = ctx_base.setdefault("state", {})
    execution_attempted = bool(state.get("execution_attempted"))
    execution_failed = bool(state.get("execution_failed"))
    execution_succeeded = bool(state.get("execution_succeeded"))
    generated_ids: set[str] = set(state.get("generated_ids") or [])
    submission_blocked = bool(state.get("submission_blocked"))
    request = str(state.get('request') or next(
        (m.get("content") or "" for m in reversed(messages) if m.get("role") == "user"), ""))
    if _no_new_image_work(current_request(state)) or explicit_repair(current_request(state)):
        request = current_request(state)
    note: dict | None = None
    summary_only = False
    async def workflow_pause(question: dict, ignored: list | None = None):
        for extra in ignored or []:
            messages.append({'role': 'tool', 'tool_call_id': extra['id'],
                'content': json.dumps({'error': '本阶段由平台统一进行计划或结果确认，重复提问已忽略'}, ensure_ascii=False)})
        call_id = 'workflow_' + str(time.time_ns())
        pending = {'call_id': call_id, 'tool': 'ask_user', **question}
        messages.append({'role': 'assistant', 'content': None, 'tool_calls': [{'id': call_id, 'type': 'function',
            'function': {'name': 'ask_user', 'arguments': json.dumps(question, ensure_ascii=False)}}]})
        await emit('input.required', pending)
        return TurnResult(status='waiting_user', messages=messages, text=question['question'], pending=pending)

    while True:
        # The service restores this count from durable events, including after restart.
        question_budget_spent = bool(state.get('generation_questions', 0) and _needs_execution(request)
                                     and not execution_attempted)
        visible_specs = [t.spec() for t in tools.values() if not (question_budget_spent and t.suspends)]
        step: ModelStep | None = None
        for attempt in range(2):
            view = await prepare(messages, attempt > 0) if prepare else messages
            try:
                async for kind, value in model.stream(view, visible_specs):
                    if kind == "text":
                        pass  # A model step is a draft until execution checks accept it.
                    elif kind == "reset":
                        pass  # Route-local drafts were never published.
                    elif kind == "step":
                        step = value
                break
            except ContextOverflow:
                if attempt or not prepare:
                    raise
                logger.warning("[agent2] context overflow, forcing compaction")
        assert step is not None
        if isinstance(step.usage, dict) and step.usage:
            try:
                from ..job_store import record_llm_usage
                u = ctx_base.get("user") or {}
                record_llm_usage(
                    user_id=u.get("id") if isinstance(u, dict) else None,
                    session_id=ctx_base.get("session_id"),
                    turn_id=ctx_base.get("turn_id"),
                    source="agent2",
                    provider=step.route.get("provider") if isinstance(step.route, dict) else None,
                    model=(step.route.get("model") if isinstance(step.route, dict) else None) or "unknown",
                    input_tokens=int(step.usage.get("input_tokens") or 0),
                    output_tokens=int(step.usage.get("output_tokens") or 0),
                    total_tokens=int(step.usage.get("total_tokens") or 0),
                    cost=step.usage.get("cost"),
                    usage_source=str(step.usage.get("usage_source") or "upstream"),
                )
            except Exception:
                logger.exception("[agent2] failed to record llm usage")
        if note in messages:  # 纠正提示只给模型看这一次，不进会话历史
            messages.remove(note)
        logger.info("[agent2] turn %s step via %s tools=%s", ctx_base.get("turn_id"), step.route,
                    [c["name"] for c in step.tool_calls])
        plan_complete = False
        if not step.tool_calls and state.get('workflow_id') and not _no_new_image_work(request):
            from . import skill_plan, store as plan_store
            question = await skill_plan.advance(ctx_base, tools, messages, emit)
            if question:
                return await workflow_pause(question)
            plan = skill_plan.project(plan_store.list_events(ctx_base['session_id']))
            if plan and plan.get('complete'):
                plan_complete = True
                submission_blocked = False
                step.text = skill_plan.delivery_text(plan)
            elif plan and not plan.get('paused'):
                progress = len(plan['outputs'])
                if state.get('_workflow_prompted_at') != progress:
                    state['_workflow_prompted_at'] = progress
                    note = {'role': 'system', 'content': skill_plan.summary(plan)
                            + '请继续执行计划中尚未提交、前置已核查确认的步骤；填写plan_step_id，不能只回复完成。不要重复提交已有结果。'}
                    messages.append(note)
                    continue
                return await workflow_pause({'question': skill_plan.summary(plan) + '是否继续执行未完成步骤？',
                    'options': ['继续执行计划', '暂停'], 'workflow_id': plan['id'], 'workflow_action': 'continue_plan'})
        unexecuted = (not step.tool_calls and not execution_attempted and not plan_complete
                      and (_unsupported_work_claim(step.text or "", request, messages, state.get('tool_outcomes'))
                           or (state.get("continuation_required") and not _no_new_image_work(request))))
        failed_claim = (not step.tool_calls and execution_failed and not execution_succeeded
                        and bool(_NEW_WORK_CLAIM.search(step.text or "") or _CLAIMS_DONE.search(step.text or ""))
                        and not _HONEST_STOP.search(step.text or ""))
        if not step.tool_calls and submission_blocked and not _no_new_image_work(request):
            await emit("message.reset", {"draft_only": True})
            count = int(state.get("submission_corrections", 0))
            if count >= 2:
                raise RuntimeError(_submission_stop_message(generated_ids, execution_attempted))
            state["submission_corrections"] = count + 1
            note = {"role": "system", "content": "上一笔图片请求在付费前被参数/预检拒绝，尚未提交，不能结束成已完成。"
                    "依据工具的明确反馈修正后重新调用；不要更换用户素材、跳过预检或要求重传已有图片。"
                    "确实需要用户决定时调用 ask_user。此许可不适用于已提交、失败或状态不明的服务商任务。"}
            messages.append(note)
            continue
        if failed_claim:
            await emit("message.reset", {"draft_only": True})
            # The operation was already attempted: never force a second paid
            # submission just to correct an inaccurate final answer.
            raise RuntimeError("图片工具未返回成功结果，不能报告已完成；请核对已有任务，不要重复提交。")
        lookup_promise = (not step.tool_calls and not execution_attempted and _no_new_image_work(request)
                          and bool(re.search(r"(?:^|[。！？!?；;\n])\s*(?:好的[，,]\s*)?(?:现在|这就|马上|我会|正在为你)"
                                             r"(?:为你|帮你)?(?:开始|继续)?(?:生成|处理|去除|调整|出图)", step.text or "")))
        if lookup_promise:
            await emit("message.reset", {"draft_only": True})
            if corrected:
                raise RuntimeError("未找到本轮执行证据，不能声称已生成或正在处理；请查看已有任务状态。")
            corrected = True
            note = {"role": "system", "content": "用户本轮仅查询已有结果，不授权新任务。请如实说明已有工具结果；"
                    "如果先前没有实际执行就明确告知，没有任务在处理。不得说现在开始、正在处理或已完成，不得新建付费请求。"}
            messages.append(note)
            continue
        if unexecuted and corrected:
            await emit("message.reset", {"draft_only": True})
            if summary_only:
                raise RuntimeError('工具结果已保留，但汇总回复仍与执行记录不一致；未重新执行任务。')
            if not _needs_execution(request):
                raise RuntimeError('未找到支持本轮完成声明的任务执行记录，已停止；未自动重复执行。')
            raise RuntimeError("Agent 未实际执行本轮图片任务，已停止，未自动重复提交。请重试或联系管理员。")
        if unexecuted and not corrected:
            # Correct an unpublished draft once; never erase an accepted reply.
            corrected = True
            logger.warning("[agent2] turn %s unsupported completion claim via %s: %s",
                           ctx_base.get("turn_id"), step.route, (step.text or "")[:80])
            await emit("message.reset", {"draft_only": True})
            summary_only = (not _needs_execution(request) and bool(state.get('tool_outcomes')))
            if summary_only:
                note = {'role': 'system', 'content': '已有工具执行记录，请只依据实际成功或失败结果修正汇总文字。'
                        '非生图工具不证明已生成或修改图片；不要重新执行审核、读表或新建图片任务。'}
                messages.append(note)
                continue
            if hasattr(model, "require_tool_once"):
                model.require_tool_once = True
            correction = FAKE_DONE_NOTE if _needs_execution(request) else (
                '系统检查：本轮没有调用任何工具，不能凭空声称完成了用户任务。'
                '需要工具时调用与用户请求对应的工具；普通解释可直接回答。不要为了核对、读表或检索而调用生图工具。')
            note = {"role": "system", "content": correction}
            messages.append(note)
            continue
        if summary_only and step.tool_calls:
            raise RuntimeError('已有工具结果，仅需修正汇总回复，未重复执行任务；结果已保留。')
        assistant: dict[str, Any] = {"role": "assistant", "content": step.text or None}
        if step.tool_calls:
            assistant["tool_calls"] = [
                {"id": c["id"], "type": "function", "function": {"name": c["name"], "arguments": c["arguments"] or "{}"}}
                for c in step.tool_calls
            ]
        messages.append(assistant)
        if step.tool_calls and checkpoint:
            checkpoint(messages)  # 工具开始前先落库：中途中断也知道发起过哪些调用
        if step.text:
            final_text = step.text
        if not step.tool_calls:
            if contradicts_output_facts(final_text, state):
                # Only override when the model's reply contradicts actual inspected/repaired outputs,
                # using a user-friendly summary without internal IDs or raw inspection receipts.
                final_text = user_facing_output_summary(state)
                assistant["content"] = final_text
                await emit("message.reset", {"draft_only": True})
            target = requested_image_count(request)
            outputs = state.get("outputs") or {}
            generated_count = sum(not output.get("repair_of") for output in outputs.values()) if outputs else len(generated_ids)
            if target and generated_ids and generated_count < target:
                await emit("message.reset", {"draft_only": True})
                question = f"你要求生成{target}张，本轮实际只生成{generated_count}张。是否继续补足，还是保留当前结果？"
                call_id = f"quantity_{time.time_ns()}"
                pending = {"call_id": call_id, "tool": "ask_user", "question": question,
                           "options": ["继续补足", "保留当前结果"]}
                messages.append({"role": "assistant", "content": None, "tool_calls": [{
                    "id": call_id, "type": "function", "function": {"name": "ask_user",
                    "arguments": json.dumps({"question": question, "options": pending["options"]}, ensure_ascii=False)}}]})
                await emit("input.required", pending)
                return TurnResult(status="waiting_user", messages=messages, text=question, pending=pending)
            if final_text:
                await emit("message.delta", {"text": final_text})
            return TurnResult(status="done", messages=messages, text=final_text)

        if step.text and not any(c['name'] in _IMAGE_EXECUTORS or c['name'] == 'ask_user' for c in step.tool_calls):
            await emit("message.delta", {"text": step.text})
        suspending = [c for c in step.tool_calls if tools.get(c["name"]) and tools[c["name"]].suspends]
        normal = [c for c in step.tool_calls if c not in suspending]
        if question_budget_spent and suspending:
            for call in suspending:
                messages.append({'role': 'tool', 'tool_call_id': call['id'], 'content': json.dumps({
                    'error': '本轮已询问过一次。不要继续追问创作细节，沿用已有要求，缺失信息自行合理补全并执行生图。'
                             '不得更换用户素材、擅自改用不支持的替代方案或重复提交已有任务。'}, ensure_ascii=False)})
            suspending = []
            state['continuation_required'] = True
            count = int(state.get('_extra_generation_questions', 0)) + 1
            state['_extra_generation_questions'] = count
            if count >= 2:
                raise RuntimeError('Agent仍未执行已确认的生图任务，未重复询问或提交付费任务。')
        blocked = [c for c in normal if c["name"] in _IMAGE_EXECUTORS and _no_new_image_work(request)]
        normal = [c for c in normal if c not in blocked]
        for call in blocked:
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": json.dumps({
                "error": "本轮仅查询、取消或索要提示词，未授权新建图片任务；请如实回答，不要重新提交。"}, ensure_ascii=False)})
        results = await asyncio.gather(*[
            _run_tool(tools.get(c["name"]), c["name"], c, ctx_base, emit) for c in normal
        ])
        generation_results = [json.loads(content) for call, content in zip(normal, results)
                              if call["name"] == "generate_image"]
        if generation_results:
            submission_blocked = any(pre_submission_result(result) for result in generation_results)
        for call, content in zip(normal, results):
            if call["name"] in _IMAGE_EXECUTORS:
                result = json.loads(content)
                pre_submission = pre_submission_result(result)
                if not pre_submission:
                    execution_attempted = True
                if call["name"] == "generate_image":
                    if result.get("code") == "submission_rejected" and result.get("submitted") is False:
                        state["submission_rejections"] = int(state.get("submission_rejections", 0)) + 1
                        if state["submission_rejections"] >= 6:
                            raise RuntimeError(_submission_stop_message(generated_ids, execution_attempted))
                if call["name"] == "generate_image" and isinstance(result, dict):
                    generated_ids.update(i["id"] for i in result.get("images", [])
                                         if isinstance(i, dict) and i.get("id"))
                successful = bool(isinstance(result, dict) and (result.get("images") or result.get("zip_url")))
                execution_succeeded = execution_succeeded or successful
                execution_failed = execution_failed or (not successful and not pre_submission)
                if successful:
                    state["continuation_required"] = False
        state.update(execution_attempted=execution_attempted, execution_failed=execution_failed,
                     execution_succeeded=execution_succeeded, generated_ids=sorted(generated_ids),
                     submission_blocked=submission_blocked)
        for call, content in zip(normal, results):
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": content})
        if checkpoint:
            checkpoint(messages)
        if state.get('workflow_id') and not _no_new_image_work(request):
            from . import skill_plan, store as plan_store
            question = await skill_plan.advance(ctx_base, tools, messages, emit)
            if question:
                return await workflow_pause(question, suspending)
            if suspending:
                allowed = []
                for call in suspending:
                    try:
                        reason = json.loads(call.get('arguments') or '{}').get('reason')
                    except (ValueError, AttributeError):
                        reason = None
                    if reason in {'intent_ambiguity', 'unsupported_capability', 'new_material_conflict'}:
                        allowed.append(call)
                    else:
                        messages.append({'role': 'tool', 'tool_call_id': call['id'], 'content': json.dumps({
                            'error': '当前步骤没有声明人工确认点，且平台未发现新的待确认问题。请按已明确的技能流程继续，不要额外要求确认；确有新歧义或能力限制时说明reason。'}, ensure_ascii=False)})
                suspending = allowed
                if not suspending:
                    plan = skill_plan.project(plan_store.list_events(ctx_base['session_id']))
                    progress_key = (plan['id'], len(plan['outputs'])) if plan else None
                    previous, count = state.get('_redundant_workflow_questions', (None, 0))
                    count = count + 1 if previous == progress_key else 1
                    state['_redundant_workflow_questions'] = (progress_key, count)
                    if count >= 3:
                        raise RuntimeError('Agent重复要求流程之外的确认，已暂停；已有结果和执行进度已保留，未重复提交图片任务。')
                    if checkpoint:
                        checkpoint(messages)
                    continue
        # A tool-detected material conflict must actually pause, not merely ask
        # the planning model to remember to ask the user on its next step.
        clarification = next((json.loads(content).get("clarification") for content in results
                              if isinstance(json.loads(content), dict) and json.loads(content).get("clarification")), None)
        if clarification and (not suspending or clarification.get('confirmation_type') == 'repair'):
            for extra in suspending:
                messages.append({'role': 'tool', 'tool_call_id': extra['id'],
                                 'content': json.dumps({'error': '已使用实际检查结果提问，重复问题已忽略'}, ensure_ascii=False)})
            call_id = f"clarify_{time.time_ns()}"
            messages.append({"role": "assistant", "content": None, "tool_calls": [{
                "id": call_id, "type": "function", "function": {"name": "ask_user",
                "arguments": json.dumps(clarification, ensure_ascii=False)}}]})
            pending = {"call_id": call_id, "tool": "ask_user", **clarification}
            await emit("input.required", pending)
            return TurnResult(status="waiting_user", messages=messages, text=final_text, pending=pending)
        if suspending:
            call = suspending[0]
            # 同一步里多余的提问直接回复"已忽略"，保证消息序列完整
            for extra in suspending[1:]:
                messages.append({"role": "tool", "tool_call_id": extra["id"],
                                 "content": json.dumps({"error": "一次只能提一个问题，已忽略"}, ensure_ascii=False)})
            try:
                args = json.loads(call.get("arguments") or "{}")
            except ValueError:
                args = {}
            pending = {"call_id": call["id"], "tool": call["name"], **(args if isinstance(args, dict) else {})}
            await emit("input.required", pending)
            return TurnResult(status="waiting_user", messages=messages, text=final_text, pending=pending)
