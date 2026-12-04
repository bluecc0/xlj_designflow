"""PydanticAI runtime adapter for DesignFlow Agent v3.

- RoutedModel subclasses pydantic_ai.models.Model and bridges directly to backend.model_routing
  (Sub2API free route -> APIMart fallback, proxy, circuit breaker, user quota, LLM usage billing).
- Supports real-time streaming text deltas + streaming tool calls.
- WorkspaceDeps is the strongly-typed RunContext dependency container shared by all tools.
"""
from __future__ import annotations

import json
import logging
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, AsyncIterator

import httpx
from pydantic_ai import Agent, DeferredToolRequests, ExternalToolset, ToolDefinition
from pydantic_ai.messages import (
    ModelMessage,
    ModelRequest,
    ModelResponse,
    ModelResponsePart,
    ModelResponseStreamEvent,
    RetryPromptPart,
    SystemPromptPart,
    TextPart,
    ToolCallPart,
    ToolReturnPart,
    UserPromptPart,
)
from pydantic_ai.models import Model, ModelRequestParameters, StreamedResponse
from pydantic_ai.settings import ModelSettings
from pydantic_ai.usage import RequestUsage

from ..model_routing import (
    ModelRoutingError,
    RouteHTTPError,
    _check_response_error,
    _client_options,
    _headers,
    _payload,
    chat_completions_endpoint,
    get_model_routes,
    get_usage_user,
    route_failed,
    route_succeeded,
)
from .events import EventBus
from .state import SessionWorkspace

logger = logging.getLogger(__name__)

_OVERFLOW_HINTS = (
    "context_length", "context length", "maximum context", "too many tokens",
    "prompt is too long", "input is too long", "context window",
)


class ContextOverflowError(ModelRoutingError):
    """Upstream reported context window overflow; caller may compact and retry."""


# ── Strongly-typed Tool Dependency Container ──────────────────────────────────

@dataclass
class WorkspaceDeps:
    user: dict[str, Any]
    session_id: str
    turn_id: str
    user_turn_text: str
    workspace: SessionWorkspace
    bus: EventBus
    selected_skill: str = ""
    turn_uploads: list[dict[str, Any]] = field(default_factory=list)
    turn_characters: list[dict[str, Any]] = field(default_factory=list)
    pose_cache: dict[str, bytes] = field(default_factory=dict)
    user_cancelled: set[str] = field(default_factory=set)

    @property
    def user_id(self) -> str:
        return str(self.user.get("id") or "")

    @property
    def is_admin(self) -> bool:
        return bool(self.user.get("role") == "admin")


# ── OpenAI-compatible Message & Tool Conversion ───────────────────────────────

def _tool_def_to_openai(td: ToolDefinition) -> dict[str, Any]:
    return {
        "type": "function",
        "function": {
            "name": td.name,
            "description": td.description or "",
            "parameters": td.parameters_json_schema or {"type": "object", "properties": {}},
        },
    }


def _messages_to_openai(messages: list[ModelMessage], instructions: str | None = None) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    if instructions:
        out.append({"role": "system", "content": instructions})

    for msg in messages:
        if isinstance(msg, ModelRequest):
            if getattr(msg, "instructions", None) and not instructions:
                out.append({"role": "system", "content": str(msg.instructions)})
            for part in msg.parts:
                if isinstance(part, SystemPromptPart):
                    out.append({"role": "system", "content": part.content})
                elif isinstance(part, UserPromptPart):
                    if isinstance(part.content, str):
                        out.append({"role": "user", "content": part.content})
                    else:
                        text_bits = [str(item) for item in part.content if isinstance(item, str)]
                        out.append({"role": "user", "content": "\n".join(text_bits)})
                elif isinstance(part, ToolReturnPart):
                    content = (
                        part.content
                        if isinstance(part.content, str)
                        else json.dumps(part.content, ensure_ascii=False, default=str)
                    )
                    out.append({
                        "role": "tool",
                        "tool_call_id": part.tool_call_id,
                        "content": content,
                    })
                elif isinstance(part, RetryPromptPart) or getattr(part, "part_kind", "") == "retry-prompt":
                    if getattr(part, "tool_call_id", None):
                        out.append({
                            "role": "tool",
                            "tool_call_id": part.tool_call_id,
                            "content": json.dumps({"error": part.model_response()}, ensure_ascii=False),
                        })
                    else:
                        out.append({"role": "user", "content": part.model_response()})
        elif isinstance(msg, ModelResponse):
            text_parts = [p.content for p in msg.parts if isinstance(p, TextPart) and p.content]
            tool_calls = [
                {
                    "id": p.tool_call_id,
                    "type": "function",
                    "function": {
                        "name": p.tool_name,
                        "arguments": p.args if isinstance(p.args, str) else json.dumps(p.args or {}, ensure_ascii=False),
                    },
                }
                for p in msg.parts
                if isinstance(p, ToolCallPart)
            ]
            entry: dict[str, Any] = {"role": "assistant", "content": "".join(text_parts) or None}
            if tool_calls:
                entry["tool_calls"] = tool_calls
            out.append(entry)
    return out


def _estimate_tokens_raw(messages: list[dict[str, Any]]) -> int:
    text = json.dumps(messages, ensure_ascii=False)
    wide = sum(1 for ch in text if ord(ch) > 0x2E7F)
    return wide + (len(text) - wide) // 4


def _record_usage_safe(
    *,
    session_id: str | None,
    turn_id: str | None,
    route_provider: str,
    route_model: str,
    usage: RequestUsage,
    cost: Any = None,
    usage_source: str = "upstream",
) -> None:
    try:
        from ..job_store import record_llm_usage

        record_llm_usage(
            user_id=get_usage_user(),
            session_id=session_id,
            turn_id=turn_id,
            source="agent3",
            provider=route_provider,
            model=route_model or "unknown",
            input_tokens=int(usage.input_tokens or 0),
            output_tokens=int(usage.output_tokens or 0),
            total_tokens=int((usage.input_tokens or 0) + (usage.output_tokens or 0)),
            cost=cost,
            usage_source=usage_source,
        )
    except Exception:
        logger.debug("[agent3] failed to record llm usage", exc_info=True)


# ── RoutedModel (PydanticAI Model implementation over model_routing.py) ───────

class _RoutedStreamedResponse(StreamedResponse):
    def __init__(
        self,
        *,
        model_request_parameters: ModelRequestParameters,
        route_model: str,
        route_provider: str,
        route_base_url: str,
        openai_messages: list[dict[str, Any]],
        openai_tools: list[dict[str, Any]],
        temperature: float,
        purpose: str,
        timeout: float,
        session_id: str | None,
        turn_id: str | None,
        chunks: list[dict[str, Any]],
        usage_data: dict[str, Any] | None,
    ) -> None:
        super().__init__(model_request_parameters)
        self._model_name = route_model
        self._provider_name = route_provider
        self._provider_url = route_base_url
        self._timestamp = datetime.now(timezone.utc)
        self._chunks = chunks
        self._usage_data = usage_data
        self._openai_messages = openai_messages
        self._session_id = session_id
        self._turn_id = turn_id

    @property
    def model_name(self) -> str:
        return self._model_name

    @property
    def provider_name(self) -> str | None:
        return self._provider_name

    @property
    def provider_url(self) -> str | None:
        return self._provider_url

    @property
    def timestamp(self) -> datetime:
        return self._timestamp

    async def _get_event_iterator(self) -> AsyncIterator[ModelResponseStreamEvent]:
        out_chars = 0
        for chunk in self._chunks:
            for choice in chunk.get("choices") or []:
                delta = choice.get("delta") or choice.get("message") or {}
                content = delta.get("content")
                if content:
                    out_chars += len(content)
                    for ev in self._parts_manager.handle_text_delta(
                        vendor_part_id="content",
                        content=content,
                    ):
                        yield ev
                for tc in delta.get("tool_calls") or []:
                    idx = int(tc.get("index", 0))
                    fn = tc.get("function") or {}
                    name = fn.get("name") or None
                    args = fn.get("arguments")
                    if name:
                        out_chars += len(name)
                    if args:
                        out_chars += len(args)
                    ev = self._parts_manager.handle_tool_call_delta(
                        vendor_part_id=f"tc_{idx}",
                        tool_name=name,
                        args=args if args != "" else None,
                        tool_call_id=tc.get("id") or None,
                    )
                    if ev is not None:
                        yield ev

        if isinstance(self._usage_data, dict):
            in_tok = int(self._usage_data.get("prompt_tokens") or self._usage_data.get("input_tokens") or 0)
            out_tok = int(self._usage_data.get("completion_tokens") or self._usage_data.get("output_tokens") or 0)
            self._usage = RequestUsage(input_tokens=in_tok, output_tokens=out_tok)
            _record_usage_safe(
                session_id=self._session_id,
                turn_id=self._turn_id,
                route_provider=self._provider_name,
                route_model=self._model_name,
                usage=self._usage,
                cost=self._usage_data.get("cost"),
                usage_source="upstream",
            )
        else:
            in_tok = _estimate_tokens_raw(self._openai_messages)
            out_tok = max(1, out_chars // 3)
            self._usage = RequestUsage(input_tokens=in_tok, output_tokens=out_tok)
            _record_usage_safe(
                session_id=self._session_id,
                turn_id=self._turn_id,
                route_provider=self._provider_name,
                route_model=self._model_name,
                usage=self._usage,
                usage_source="estimated",
            )


class _LiveRoutedStreamedResponse(StreamedResponse):
    """True token-by-token live SSE stream over httpx once the route connects with HTTP 200."""

    def __init__(
        self,
        *,
        model_request_parameters: ModelRequestParameters,
        route: Any,
        response: httpx.Response,
        openai_messages: list[dict[str, Any]],
        session_id: str | None,
        turn_id: str | None,
    ) -> None:
        super().__init__(model_request_parameters)
        self._route = route
        self._response = response
        self._openai_messages = openai_messages
        self._session_id = session_id
        self._turn_id = turn_id
        self._timestamp = datetime.now(timezone.utc)

    @property
    def model_name(self) -> str:
        return self._route.model

    @property
    def provider_name(self) -> str | None:
        return self._route.provider

    @property
    def provider_url(self) -> str | None:
        return self._route.base_url

    @property
    def timestamp(self) -> datetime:
        return self._timestamp

    async def _get_event_iterator(self) -> AsyncIterator[ModelResponseStreamEvent]:
        usage_data: dict[str, Any] | None = None
        finished = False
        out_chars = 0
        async for line in self._response.aiter_lines():
            if not line.startswith("data:"):
                continue
            raw = line[5:].strip()
            if not raw:
                continue
            if raw == "[DONE]":
                finished = True
                break
            chunk = json.loads(raw)
            _check_response_error(chunk)
            if isinstance(chunk.get("usage"), dict):
                usage_data = chunk["usage"]
            for choice in chunk.get("choices") or []:
                delta = choice.get("delta") or choice.get("message") or {}
                content = delta.get("content")
                if content:
                    out_chars += len(content)
                    for ev in self._parts_manager.handle_text_delta(
                        vendor_part_id="content",
                        content=content,
                    ):
                        yield ev
                for tc in delta.get("tool_calls") or []:
                    idx = int(tc.get("index", 0))
                    fn = tc.get("function") or {}
                    name = fn.get("name") or None
                    args = fn.get("arguments")
                    if name:
                        out_chars += len(name)
                    if args:
                        out_chars += len(args)
                    ev = self._parts_manager.handle_tool_call_delta(
                        vendor_part_id=f"tc_{idx}",
                        tool_name=name,
                        args=args if args != "" else None,
                        tool_call_id=tc.get("id") or None,
                    )
                    if ev is not None:
                        yield ev
                if choice.get("finish_reason"):
                    finished = True

        if not finished:
            raise ModelRoutingError("模型流响应中断")
        route_succeeded(self._route)

        if isinstance(usage_data, dict):
            in_tok = int(usage_data.get("prompt_tokens") or usage_data.get("input_tokens") or 0)
            out_tok = int(usage_data.get("completion_tokens") or usage_data.get("output_tokens") or 0)
            self._usage = RequestUsage(input_tokens=in_tok, output_tokens=out_tok)
            _record_usage_safe(
                session_id=self._session_id,
                turn_id=self._turn_id,
                route_provider=self._route.provider,
                route_model=self._route.model,
                usage=self._usage,
                cost=usage_data.get("cost"),
                usage_source="upstream",
            )
        else:
            in_tok = _estimate_tokens_raw(self._openai_messages)
            out_tok = max(1, out_chars // 3)
            self._usage = RequestUsage(input_tokens=in_tok, output_tokens=out_tok)
            _record_usage_safe(
                session_id=self._session_id,
                turn_id=self._turn_id,
                route_provider=self._route.provider,
                route_model=self._route.model,
                usage=self._usage,
                usage_source="estimated",
            )


class RoutedModel(Model):
    """PydanticAI Model backed by DesignFlow's model_routing (Sub2API -> APIMart)."""

    def __init__(
        self,
        purpose: str = "agent_llm",
        *,
        timeout: float = 90.0,
        session_id: str | None = None,
        turn_id: str | None = None,
    ) -> None:
        super().__init__()
        self._purpose = purpose
        self._timeout = timeout
        self._session_id = session_id
        self._turn_id = turn_id

    @property
    def model_name(self) -> str:
        routes = get_model_routes(self._purpose)
        return routes[0].model if routes else f"routed:{self._purpose}"

    @property
    def system(self) -> str:
        return "designflow_routed"

    def _build_body(
        self,
        route: Any,
        messages: list[ModelMessage],
        model_settings: ModelSettings | None,
        params: ModelRequestParameters,
        *,
        stream: bool,
    ) -> tuple[list[dict[str, Any]], dict[str, Any]]:
        inst_parts = self._get_instruction_parts(messages, params)
        instructions = "\n\n".join(p.content for p in inst_parts if getattr(p, "content", None)) if inst_parts else None
        openai_msgs = _messages_to_openai(messages, instructions=instructions)
        all_tools = [*params.function_tools, *params.output_tools]
        openai_tools = [_tool_def_to_openai(td) for td in all_tools]
        temp = float((model_settings or {}).get("temperature", 0.4))
        payload: dict[str, Any] = {"messages": openai_msgs, "temperature": temp}
        if openai_tools:
            payload["tools"] = openai_tools
        return openai_msgs, _payload(route, payload, stream=stream)

    def _resolve_routes(self):
        from ..usage_quota import QuotaExceededError, check_user_quota, is_user_quota_exceeded

        routes = get_model_routes(self._purpose)
        uid = get_usage_user()
        if not routes:
            if uid and is_user_quota_exceeded(uid):
                try:
                    check_user_quota(uid, action="Agent 对话", allow_free_route=False)
                except QuotaExceededError as exc:
                    raise ModelRoutingError(exc.message) from exc
            raise ModelRoutingError("Agent 模型线路未配置")
        return routes, uid

    async def request(
        self,
        messages: list[ModelMessage],
        model_settings: ModelSettings | None,
        model_request_parameters: ModelRequestParameters,
    ) -> ModelResponse:
        from ..usage_quota import QuotaExceededError, check_user_quota, is_user_quota_exceeded

        routes, uid = self._resolve_routes()
        errors: list[str] = []
        down: set[str] = set()
        quota_blocked_paid = False

        for route in routes:
            if route.provider in down:
                continue
            if route.provider != "sub2api" and uid and is_user_quota_exceeded(uid):
                quota_blocked_paid = True
                errors.append(f"{route.provider}/{route.model}: 今日付费额度已达上限")
                continue
            openai_msgs, body = self._build_body(route, messages, model_settings, model_request_parameters, stream=False)
            try:
                async with httpx.AsyncClient(**_client_options(route, self._timeout)) as client:
                    resp = await client.post(
                        chat_completions_endpoint(route.base_url),
                        headers=_headers(route),
                        json=body,
                    )
                    if resp.status_code != 200:
                        detail = resp.text[:500]
                        if any(h in detail.lower() for h in _OVERFLOW_HINTS):
                            raise ContextOverflowError(detail)
                        raise RouteHTTPError(resp.status_code)
                    data = resp.json()
                    _check_response_error(data)
                route_succeeded(route)
                msg = ((data.get("choices") or [{}])[0]).get("message") or {}
                parts: list[ModelResponsePart] = []
                if msg.get("content"):
                    parts.append(TextPart(content=str(msg["content"])))
                for idx, tc in enumerate(msg.get("tool_calls") or []):
                    fn = tc.get("function") or {}
                    parts.append(
                        ToolCallPart(
                            tool_name=str(fn.get("name") or ""),
                            args=fn.get("arguments") or "{}",
                            tool_call_id=str(tc.get("id") or f"call_{idx}"),
                        )
                    )
                usage_raw = data.get("usage")
                if isinstance(usage_raw, dict):
                    usage = RequestUsage(
                        input_tokens=int(usage_raw.get("prompt_tokens") or usage_raw.get("input_tokens") or 0),
                        output_tokens=int(usage_raw.get("completion_tokens") or usage_raw.get("output_tokens") or 0),
                    )
                    _record_usage_safe(
                        session_id=self._session_id,
                        turn_id=self._turn_id,
                        route_provider=route.provider,
                        route_model=route.model,
                        usage=usage,
                        cost=usage_raw.get("cost"),
                        usage_source="upstream",
                    )
                else:
                    usage = RequestUsage(input_tokens=_estimate_tokens_raw(openai_msgs), output_tokens=64)
                    _record_usage_safe(
                        session_id=self._session_id,
                        turn_id=self._turn_id,
                        route_provider=route.provider,
                        route_model=route.model,
                        usage=usage,
                        usage_source="estimated",
                    )
                return ModelResponse(
                    parts=parts,
                    usage=usage,
                    model_name=route.model,
                    provider_name=route.provider,
                    provider_url=route.base_url,
                )
            except ContextOverflowError:
                raise
            except (httpx.HTTPError, ValueError, ModelRoutingError) as exc:
                reason = str(exc) if isinstance(exc, ModelRoutingError) else type(exc).__name__
                errors.append(f"{route.provider}/{route.model}: {reason}")
                if route_failed(route, exc):
                    down.add(route.provider)
                logger.warning("[agent3] %s route %s/%s failed: %s", self._purpose, route.provider, route.model, reason)

        if quota_blocked_paid and uid:
            try:
                check_user_quota(uid, action="Agent 对话", allow_free_route=False)
            except QuotaExceededError as exc:
                raise ModelRoutingError(exc.message) from exc
        raise ModelRoutingError("模型服务暂不可用（" + "；".join(errors) + "）")

    @asynccontextmanager
    async def request_stream(
        self,
        messages: list[ModelMessage],
        model_settings: ModelSettings | None,
        model_request_parameters: ModelRequestParameters,
        run_context: Any = None,
    ) -> AsyncIterator[StreamedResponse]:
        from ..usage_quota import QuotaExceededError, check_user_quota, is_user_quota_exceeded

        routes, uid = self._resolve_routes()
        errors: list[str] = []
        down: set[str] = set()
        quota_blocked_paid = False

        for route in routes:
            if route.provider in down:
                continue
            if route.provider != "sub2api" and uid and is_user_quota_exceeded(uid):
                quota_blocked_paid = True
                errors.append(f"{route.provider}/{route.model}: 今日付费额度已达上限")
                continue
            openai_msgs, body = self._build_body(route, messages, model_settings, model_request_parameters, stream=True)
            client = httpx.AsyncClient(**_client_options(route, self._timeout))
            stream_cm = None
            try:
                stream_cm = client.stream(
                    "POST",
                    chat_completions_endpoint(route.base_url),
                    headers=_headers(route),
                    json=body,
                )
                response = await stream_cm.__aenter__()
                if response.status_code != 200:
                    detail = (await response.aread()).decode("utf-8", "ignore")[:500]
                    await stream_cm.__aexit__(None, None, None)
                    await client.aclose()
                    if any(h in detail.lower() for h in _OVERFLOW_HINTS):
                        raise ContextOverflowError(detail)
                    raise RouteHTTPError(response.status_code)
                try:
                    yield _LiveRoutedStreamedResponse(
                        model_request_parameters=model_request_parameters,
                        route=route,
                        response=response,
                        openai_messages=openai_msgs,
                        session_id=self._session_id,
                        turn_id=self._turn_id,
                    )
                    return
                finally:
                    await stream_cm.__aexit__(None, None, None)
                    await client.aclose()
            except ContextOverflowError:
                raise
            except (httpx.HTTPError, ValueError, ModelRoutingError) as exc:
                if stream_cm is not None:
                    try:
                        await stream_cm.__aexit__(None, None, None)
                    except Exception:
                        pass
                try:
                    await client.aclose()
                except Exception:
                    pass
                reason = str(exc) if isinstance(exc, ModelRoutingError) else type(exc).__name__
                errors.append(f"{route.provider}/{route.model}: {reason}")
                if route_failed(route, exc):
                    down.add(route.provider)
                logger.warning("[agent3] %s stream %s/%s failed: %s", self._purpose, route.provider, route.model, reason)

        if quota_blocked_paid and uid:
            try:
                check_user_quota(uid, action="Agent 对话", allow_free_route=False)
            except QuotaExceededError as exc:
                raise ModelRoutingError(exc.message) from exc
        raise ModelRoutingError("模型服务暂不可用（" + "；".join(errors) + "）")


# ── External Tool Definition for ask_user (DeferredToolRequests) ──────────────

ASK_USER_TOOL_DEF = ToolDefinition(
    name="ask_user",
    description=(
        "向用户轻问一个问题并给出 2–4 个可点选项。仅在确实缺少必要信息（如无主体、缺货号、"
        "多张成片无法判断改哪张、或能力限制需确认替代方案）时使用；整轮最多提问 1 次。"
        "如果选项对应某张具体图片，务必在 structured_options 中填好对应 artifact_id。"
    ),
    parameters_json_schema={
        "type": "object",
        "properties": {
            "question": {"type": "string", "description": "简洁自然的问题（不暴露内部 img_ ID）"},
            "options": {
                "type": "array",
                "items": {"type": "string"},
                "maxItems": 4,
                "description": "2–4 个简短可点击选项文本",
            },
            "structured_options": {
                "type": "array",
                "maxItems": 4,
                "description": "可选：带结构化绑定的选项（如选择哪张图返修时绑定真实 artifact_id）",
                "items": {
                    "type": "object",
                    "properties": {
                        "label": {"type": "string"},
                        "choice_id": {"type": "string"},
                        "artifact_id": {"type": "string"},
                    },
                    "required": ["label"],
                },
            },
            "kind": {
                "type": "string",
                "enum": ["clarify", "select_target", "capability_consent", "workflow_confirm"],
                "description": "提问类型",
            },
        },
        "required": ["question"],
    },
)


def create_agent(model: Model | str | None = None) -> Agent[WorkspaceDeps, str | DeferredToolRequests]:
    """Assemble the PydanticAI Agent with all 21 internal tools + external ask_user."""
    from .tools import register_all_tools

    agent: Agent[WorkspaceDeps, str | DeferredToolRequests] = Agent(
        model=model or RoutedModel(),
        deps_type=WorkspaceDeps,
        output_type=[str, DeferredToolRequests],
        toolsets=[ExternalToolset([ASK_USER_TOOL_DEF])],
        retries=3,
    )
    register_all_tools(agent)
    return agent
