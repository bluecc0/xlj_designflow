"""会话服务：轮次生命周期、事件落库与推送、上传图片登记。"""
from __future__ import annotations

import asyncio
import json
import logging
import re
import uuid
from pathlib import Path
from typing import AsyncIterator
from types import SimpleNamespace

from .. import user_profile
from ..ai_image import _safe_user_id
from ..character_cards import build_agent_note, load_card_refs
from ..config import settings
from . import memory, prompts as _prompts, store
from .context import ContextManager
from .engine import (ModelClient, RoutedModelClient, Tool, run_loop, user_cancelled,
                     _needs_execution, _no_new_image_work, reconcile_submission_state, restore_tool_outcomes)
from .image_constraints import memory_model_preferences, explicit_models, explicit_output_parameters
from .prompts import build_system_prompt
from .tools import build_tools
from .execution_state import snapshot, restore
from .skill_workflow import active_context
from .request_intent import diagnostic_request
from . import skill_plan

logger = logging.getLogger(__name__)

_NEXT_RE = re.compile(r"\[\[NEXT:\s*(.+?)\]\]\s*$", re.S)
_PAUSE_ANSWER_RE = re.compile(r"^\s*(?:请|先)?暂停(?:一下|本轮任务|这次任务|生图|生成)?(?:[，,。！!；;\s]|$)")
_running: dict[str, asyncio.Task] = {}
INTERRUPTED_NOTE = "这一步没有完成（本轮被停止、中断，或用户改发了新消息）"


class TurnBusy(Exception):
    """同一会话已有运行中的轮次。"""

# 测试可替换
model_factory = RoutedModelClient
tools_factory = build_tools


def sse(event: dict) -> str:
    return f"event: {event['type']}\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"


TABLE_SUFFIXES = {".xlsx", ".xlsm", ".csv"}


def slim_table(data: bytes, filename: str) -> bytes:
    """表格保存前去掉嵌入图片和外部链接缓存（核对用不到，带着动辄上百 MB）。耗 CPU，调用方放到工作线程里跑。"""
    from ..price_check import slim_xlsx
    return slim_xlsx(data, filename)


def save_upload(user: dict, session_id: str, data: bytes, filename: str) -> dict:
    suffix = Path(filename or "").suffix.lower() or ".png"
    kind = "table" if suffix in TABLE_SUFFIXES else "upload"
    if kind == "upload" and suffix not in {".png", ".jpg", ".jpeg", ".webp"}:
        suffix = ".png"
    safe_user = re.sub(r"[^A-Za-z0-9_-]", "_", str(user["id"])) or "user"
    folder = settings.output_path / "agent2-uploads" / safe_user / session_id
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{uuid.uuid4().hex}{suffix}"
    path.write_bytes(data)
    url = "/output/" + path.relative_to(settings.output_path).as_posix()
    return store.create_artifact(session_id=session_id, user_id=user["id"], kind=kind, url=url,
                                 path=str(path), label=filename or "")


def _split_next(text: str) -> tuple[str, list[str]]:
    match = _NEXT_RE.search(text or "")
    if not match:
        return text, []
    options = [o.strip() for o in match.group(1).split("|") if o.strip()][:3]
    return text[:match.start()].rstrip(), options


def settle_tool_calls(convo: list[dict], note: str = INTERRUPTED_NOTE) -> list[dict]:
    """补齐没有结果的工具调用，保证消息序列合法；这次调用已经生成的图片 ID 一并写进结果。"""
    answered = {m.get("tool_call_id") for m in convo if m.get("role") == "tool"}
    out: list[dict] = []
    pending: list[dict] = []

    def flush():
        for call in pending:
            result = {"error": note}
            images = store.list_call_artifacts(call["id"])
            if images:
                result["images"] = images
            out.append({"role": "tool", "tool_call_id": call["id"], "content": json.dumps(result, ensure_ascii=False)})
        pending.clear()

    for m in convo:
        if m.get("role") != "tool":
            flush()
        out.append(m)
        if m.get("role") == "assistant" and m.get("tool_calls"):
            pending.extend(c for c in m["tool_calls"] if c.get("id") not in answered)
    flush()
    return out


def _build_turn_system_prompt(skill_dir, user_id: str, *, include_hidden_skills: bool = False) -> str:
    mem_index = memory.memory_index(user_id)
    if build_system_prompt is not _prompts.build_system_prompt:
        return build_system_prompt(skill_dir, mem_index)
    pref_model = ""
    if user_id:
        try:
            pref_model = str(user_profile.load_preferences(str(user_id)).get("default_model") or "")
        except Exception:
            pref_model = ""
    mem_model, forbidden = memory_model_preferences(memory.list_memories(user_id) if user_id else [])
    return build_system_prompt(
        skill_dir,
        mem_index,
        default_model=pref_model,
        memory_model=mem_model,
        forbidden_models=forbidden,
        include_hidden_skills=include_hidden_skills,
    )


async def _prepare_with_memory(
    context,
    messages: list[dict],
    force: bool,
    user_id: str,
    skill_dir,
    *,
    include_hidden_skills: bool = False,
):
    # Refresh before every decision, including tool continuations and overflow retries.
    messages[0] = {
        "role": "system",
        "content": _build_turn_system_prompt(skill_dir, user_id, include_hidden_skills=include_hidden_skills),
    }
    return await context.prepare(messages, force)


async def _drive(*, user: dict, session: dict, turn_id: str, messages: list[dict],
                 tools: dict[str, Tool], model: ModelClient, request: str = "", selected_skill: str = "",
                 execution_state: dict | None = None, current_request: str | None = None,
                 return_pending: dict | None = None) -> AsyncIterator[str]:
    """运行引擎；事件先落库，再通过队列按顺序推给前端。"""
    queue: asyncio.Queue = asyncio.Queue()
    session_id = session["id"]

    async def emit(event_type: str, payload: dict) -> None:
        event = store.append_event(session_id, turn_id, event_type, payload)
        if event_type in {"tool.started", "tool.finished"}:
            store.record_tool_call(payload["call_id"], turn_id, payload["tool"], payload.get("args") or {},
                                   "running" if event_type == "tool.started" else ("done" if payload.get("ok") else "failed"),
                                   result=payload.get("result"), duration_ms=payload.get("duration_ms"))
        await queue.put(event)

    async def publish(event: dict) -> None:
        await queue.put(event)

    is_admin = bool(isinstance(user, dict) and user.get("role") == "admin")
    system = {
        "role": "system",
        "content": _build_turn_system_prompt(
            _user_skill_dir(user), user["id"], include_hidden_skills=is_admin,
        ),
    }
    context = ContextManager(session, emit)

    full = [system] + messages
    current_request = request if current_request is None else current_request
    state = {**restore(execution_state or {}), "request": request, "current_request": current_request,
             "selected_skill": selected_skill}
    initial_events = store.list_events(session_id)
    restore_tool_outcomes(state, initial_events, turn_id)
    state['generation_questions'] = sum(e.get('turn_id') == turn_id and e.get('type') == 'input.required'
                                        for e in initial_events)
    if state['generation_questions'] and _needs_execution(request) and not _no_new_image_work(current_request):
        full.append({'role': 'system', 'content': '本轮生图已经询问过用户。现在直接按已知要求执行，'
                     '缺失的创作细节自行合理补全，不再追问。仍须遵守真实安全、权限和工具能力边界；不得自动付费返修。'})
    state['skill_context'] = active_context(initial_events, turn_id)
    plan = skill_plan.project(initial_events)
    if skill_plan.related(plan, request, selected_skill, turn_id):
        state['workflow_id'] = plan['id']
        if not state['skill_context']:
            state['skill_context'] = plan.get('skill_context') or {}
        if plan.get('pending') and not diagnostic_request(current_request):
            await skill_plan.record_answer(session_id, turn_id, plan['pending'], current_request)

    async def prepare(msgs, force=False):
        view = await _prepare_with_memory(
            context, msgs, force, user["id"], _user_skill_dir(user), include_hidden_skills=is_admin,
        )
        intent_note = ('用户当前输入：' + current_request
            + '。以当前输入判断本次行动；完整历史只用于保留素材与既有条件，未完成的旧步骤不是新增授权。'
            '用户只要求返修某张时只调整对应图片，不顺带继续旧批次；每次返修前说明问题，用户发起才执行。')
        view = [{**view[0], 'content': view[0]['content'] + '\n' + intent_note}, *view[1:]]
        if diagnostic_request(current_request):
            names = list((state.get('skill_context') or {}).get('skills') or {})
            view = view + [{'role': 'system', 'content':
                '本轮是核查原因，不授权新建付费任务。依据实际工具调用参数和结果解释，不要用看图推测制作流程。'
                '历史错误只说明当时情况，不得当成本轮新发生的错误；没有证据不得声称技能被截断或已更新。'
                '用户当前追问是：' + current_request + '。先直接回答，不能被之前的生成指令覆盖；不重新出图、不索要重复确认。'
                '用户在已展示的阶段结果后说继续，可视为确认该阶段并授权原流程下一步，不能据此指责未确认；但不能扩大为接受未提出的替代方案。'
                + ('本轮允许用load_skill/read_skill_file只读检查本会话曾成功加载的这些技能：'
                   + '、'.join(names) + '。这不授权运行脚本、引入素材或重新生图。' if names else '')}]
        elif state.get('workflow_id'):
            current_plan = skill_plan.project(store.list_events(session_id))
            view = view + [{'role': 'system', 'content': '当前技能的持久执行计划和真实进度（不是新授权）：'
                + json.dumps(current_plan, ensure_ascii=False) + '\n仅执行已确认且无现有提交记录的步骤。'
                '每张填写plan_step_id，保留原始参考及声明的依赖图片ID。只执行技能声明的inspect和confirm节点，不新增确认或检查。'
                '要求核查却未核查时不能称为已验收；已有通过且无需人工确认的步骤直接继续，不要重复询问。'
                '整套未完成时不得宣称整套完成，不得自行改变技能或用户确定的付费规则。'}]
        return view

    title = session.get("title") or next((str(m.get("content"))[:30] for m in messages if m.get("role") == "user"), "")

    def save(msgs: list[dict], settle: bool = False) -> None:
        convo = msgs[1:]
        store.save_session_messages(session_id, settle_tool_calls(convo) if settle else convo, title=title)
        store.update_turn(turn_id, status="running", engine_state={"execution": snapshot(state)})

    async def runner():
        from ..model_routing import usage_user_scope
        uid = user.get("id") if isinstance(user, dict) else None
        with usage_user_scope(uid):
            try:
                save(full)  # 本轮的用户输入先落库
                result = await run_loop(model=model, tools=tools, messages=full, emit=emit,
                                        ctx_base={"user": user, "session_id": session_id, "turn_id": turn_id,
                                                  "state": state, "publish": publish},
                                        prepare=prepare, checkpoint=save)
                if result.status == 'done' and return_pending:
                    pending = {**return_pending, 'call_id': 'followup_' + uuid.uuid4().hex}
                    question = {k: v for k, v in pending.items() if k not in {'call_id', 'tool'}}
                    result.messages.append({'role': 'assistant', 'content': None, 'tool_calls': [{
                        'id': pending['call_id'], 'type': 'function', 'function': {'name': 'ask_user',
                        'arguments': json.dumps(question, ensure_ascii=False)}}]})
                    await emit('input.required', pending)
                    result.status, result.pending = 'waiting_user', pending
                save(result.messages)
                if result.status == "waiting_user":
                    store.update_turn(turn_id, status="waiting_user", engine_state={"pending": result.pending,
                                      "execution": snapshot(state)})
                else:
                    text, options = _split_next(result.text)
                    if options:
                        await emit("suggestions", {"options": options})
                    await emit("turn.finished", {"text": text})
                    store.update_turn(turn_id, status="done")
            except asyncio.CancelledError:
                save(full, settle=True)
                if turn_id in user_cancelled:
                    store.update_turn(turn_id, status="cancelled")
                    await emit("turn.cancelled", {})
                else:
                    # 关服、reload 等非用户取消：记为中断而不是停止，已提交的任务完成后照常补回
                    store.update_turn(turn_id, status="failed", error=INTERRUPTED_MESSAGE)
                    await emit("turn.failed", {"message": INTERRUPTED_MESSAGE})
            except Exception as exc:
                logger.exception("[agent2] turn %s failed", turn_id)
                save(full, settle=True)
                store.update_turn(turn_id, status="failed", error=str(exc)[:500])
                await emit("turn.failed", {"message": str(exc)[:300]})
            finally:
                _running.pop(turn_id, None)
                user_cancelled.discard(turn_id)
                await queue.put(None)

    task = asyncio.create_task(runner())
    _running[turn_id] = task
    while True:
        event = await queue.get()
        if event is None:
            break
        yield sse(event)


# 只有用户点停止才记 cancelled（补交付据此跳过）；其余取消一律按服务中断处理
INTERRUPTED_MESSAGE = "服务重启，本轮已中断；已提交的任务会在后台继续，完成后结果会补回到这里"


def _user_skill_dir(user: dict):
    from .. import main
    return main._user_skill_dir(user)


def claim_turn(user: dict, session: dict, text: str) -> dict:
    turn = store.claim_turn(session["id"], user["id"], text)
    if not turn:
        raise TurnBusy("上一轮还在进行中，请等它完成或先停止")
    return turn


def register_characters(user: dict, session_id: str, cards: list[dict]) -> list[dict]:
    """把角色图登记成本会话的图片 ID，返回带 artifact_ids 的人物列表。同一张图只登记一次，连续几轮选同一个角色不会重复复制。
    复制一份：卡片之后被修改、删除或取消共享，会话里的图片 ID 仍然可用。不进对话卡片，也不放进画布。"""
    registered = store.character_artifact_ids(session_id)
    people = []
    for card in cards:
        person = {"id": card["id"], "name": card["name"], "gender": card["gender"], "description": card["description"]}
        ids = []
        for image, (data, name) in zip(card["images"], load_card_refs([card])):
            artifact_id = registered.get(image["id"])
            if not artifact_id:
                file_name = f"{uuid.uuid4().hex}{Path(name).suffix}"
                out = settings.output_path / "ai-images" / _safe_user_id(user["id"]) / "character-refs" / file_name
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(data)
                artifact_id = store.create_artifact(
                    session_id=session_id, user_id=user["id"], kind="character_ref",
                    url=f"/ai-images/{_safe_user_id(user['id'])}/character-refs/{file_name}", path=str(out),
                    label=card["name"], meta={"operation": "character_ref", "card_id": card["id"], "image_id": image["id"], "person": person},
                )["id"]
            ids.append(artifact_id)
        people.append({**person, "artifact_ids": ids})
    return people


async def start_turn(user: dict, session: dict, text: str, uploads: list[dict], skill: str = "",
                     turn: dict | None = None, characters: list[dict] | None = None) -> AsyncIterator[str]:
    turn = turn or claim_turn(user, session, text)
    session = store.get_session(session["id"], user["id"]) or session  # 占用后读最新历史
    # skill 记下用户选择的技能，用于技能使用统计
    first = store.append_event(session["id"], turn["id"], "turn.started", {
        "text": text, "uploads": _upload_payload(uploads),
        **({"skill": skill} if skill else {}),
        **({"characters": characters} if characters else {})})
    yield sse(first)
    session = {**session, "title": session.get("title") or (text or "参考图")[:30]}
    content = text
    if skill:
        content = f"[用户选择了技能：{skill}，请先用 load_skill 加载它再执行]\n{content}"
    content += upload_note(uploads)
    if characters:
        content += build_agent_note(characters)
    recovered = store.take_unannounced_recovered(session["id"])
    if recovered:
        content += "\n\n[服务重启后，之前没完成的生图已在后台补回：" + "、".join(
            r["id"] + (f"（{r['label']}）" if r.get("label") else "") for r in recovered) + "]"
    messages = settle_tool_calls(store.load_session_messages(session)) + [{"role": "user", "content": content}]
    async for chunk in _drive(user=user, session=session, turn_id=turn["id"], messages=messages,
                              tools=tools_factory(), model=model_factory(), request=text, selected_skill=skill):
        yield chunk


def upload_note(uploads: list[dict]) -> str:
    """告诉模型这次上传了哪些图片和表格（ID 才能给工具用）。"""
    pictures = [u for u in uploads if u["kind"] != "table"]
    tables = [u for u in uploads if u["kind"] == "table"]
    note = ""
    if pictures:
        note += "\n\n[用户上传了图片：" + "、".join(u["id"] for u in pictures) + "]"
        note += "\n[本轮固定编号：" + "；".join(f"图片{i}={u['id']}" for i, u in enumerate(pictures, 1)) + "。编号由上传顺序确定，不需要通过看图确认；内容用途明确冲突时才询问。]"
    if tables:
        note += "\n\n[用户上传了表格：" + "、".join(f"{u['id']}（{u['label']}）" for u in tables) + "]"
    return note


def _upload_payload(uploads: list[dict]) -> list[dict]:
    return [{"id": u["id"], "url": u["url"], "kind": u["kind"], "name": u["label"]} for u in uploads]


async def resume_turn(user: dict, session: dict, turn: dict, answer: str, claimed: bool = False,
                      uploads: list[dict] | None = None) -> AsyncIterator[str]:
    state = json.loads(turn.get("engine_state") or "{}")
    pending = state.get("pending") or {}
    if not pending.get("call_id") or not (claimed or store.claim_answer(turn["id"], user["id"])):
        raise ValueError("这一轮没有在等待回答")
    session = store.get_session(session["id"], user["id"]) or session
    uploads = uploads or []
    yield sse(store.append_event(session["id"], turn["id"], "input.answered",
                                 {"answer": answer, **({"uploads": _upload_payload(uploads)} if uploads else {})}))
    reply = (answer or "（没有文字，只上传了附件）") + upload_note(uploads)
    messages = store.load_session_messages(session) + [{
        "role": "tool", "tool_call_id": pending["call_id"],
        "content": json.dumps({"answer": reply}, ensure_ascii=False)}]
    confirmation = (state.get('execution') or {}).get('submission_confirmation')
    workflow_answer = await skill_plan.record_answer(session['id'], turn['id'], pending, answer)
    if workflow_answer == 'edit':
        call_id = 'workflow_edit_' + uuid.uuid4().hex
        question = {'question': '已暂停后续执行。请说明希望修改的交付范围或执行条件；已有产物会保留，需要付费重做的部分会先告知并征求同意。',
                    'options': ['调整交付范围', '调整执行条件', '我来说明具体修改'],
                    'workflow_id': pending['workflow_id'], 'workflow_action': 'revise_plan'}
        next_pending = {'call_id': call_id, 'tool': 'ask_user', **question}
        messages.append({'role': 'assistant', 'content': None, 'tool_calls': [{'id': call_id, 'type': 'function',
            'function': {'name': 'ask_user', 'arguments': json.dumps(question, ensure_ascii=False)}}]})
        store.save_session_messages(session['id'], messages)
        store.update_turn(turn['id'], status='waiting_user', engine_state={'pending': next_pending, 'execution': state.get('execution') or {}})
        yield sse(store.append_event(session['id'], turn['id'], 'input.required', next_pending))
        return
    declined = confirmation and re.search(r'^\s*(?:不同意|不允许|不接受|不行|不要(?:替代|改|生成|出图)|别|否|暂不|停止|取消|暂停)', answer)
    if _PAUSE_ANSWER_RE.search(answer) or declined or workflow_answer == 'pause':
        text = "已暂停，原有素材和要求已保留；需要继续时告诉我即可。"
        messages.append({"role": "assistant", "content": text})
        store.save_session_messages(session["id"], messages)
        store.update_turn(turn["id"], status="done")
        yield sse(store.append_event(session["id"], turn["id"], "message.delta", {"text": text}))
        yield sse(store.append_event(session["id"], turn["id"], "turn.finished", {"text": text}))
        return
    events = store.list_events(session["id"])
    answers = [e["payload"].get("answer", "") for e in events
               if e.get("turn_id") == turn["id"] and e.get("type") == "input.answered"]
    request = str(turn.get('user_input') or '') + "\n" + "\n".join(answers)
    execution = state.get("execution")
    if execution is None:
        execution = _legacy_execution(user, session["id"], turn["id"])
    if diagnostic_request(answer):
        # Explain the latest question without inheriting old generation intent or
        # consuming the outstanding decision. The same choices remain available.
        async for chunk in _drive(user=user, session=session, turn_id=turn['id'], messages=messages,
                                  tools=tools_factory(), model=model_factory(), request=request,
                                  current_request=answer, return_pending=pending,
                                  selected_skill=store.turn_skill(turn['id']), execution_state=execution):
            yield chunk
        return
    reference_confirmation = confirmation and (confirmation.get('confirmation_type') == 'reference_roles'
        or confirmation.get('options') == ['我来更正图片编号或补图', '确认按原来指定的用途使用'])
    if reference_confirmation:
        # A role clarification is not consent to a replacement model or delivery.
        execution.pop('submission_confirmation', None)
        execution['submission_blocked'] = False
        execution['submission_corrections'] = 0
        confirmation = None
    if confirmation and confirmation.get('confirmation_type') == 'repair':
        # The repair guard validates the answer against its durable question.
        execution.pop('submission_confirmation', None)
        execution['submission_blocked'] = False
        execution['submission_corrections'] = 0
        confirmation = None
    if confirmation and workflow_answer in {'approve', 'confirm', 'resume'}:
        execution.pop('submission_confirmation', None)
    elif confirmation:
        options = confirmation.get('options') or []
        approved = answer if answer in options[:1] else ''
        if options and re.fullmatch(r'\s*(?:可以|同意|好的?|行|就这样|允许|接受)[。！!\s]*', answer):
            approved = options[0]
        if (options and re.search(r'^\s*(?:同意|允许|接受)', answer)
                and not diagnostic_request(answer) and not re.search(r'[？?]|吗\s*$|之前|以后|再决定|考虑|暂不', answer)):
            approved = answer if (explicit_models(answer) or explicit_output_parameters([{'answer': answer}])) else options[0]
        explicit_change = re.search(r'^(?:请)?(?:改用|换成|使用|用|按|选择|选|允许|同意)', answer.strip())
        bare_parameter = re.fullmatch(r'\s*(?:[1-9][0-9]*(?:\.[0-9]+)?[kK]|[1-9][0-9]*\s*[:：]\s*[1-9][0-9]*)\s*', answer)
        if (not approved and not diagnostic_request(answer) and not re.search(r'[？?]|吗\s*$', answer)
                and (explicit_change or bare_parameter)
                and (explicit_models(answer) or explicit_output_parameters([{'answer': answer}]))):
            approved = answer
        if not approved:
            call_id = 'confirmation_' + uuid.uuid4().hex
            pending = {'call_id': call_id, 'tool': 'ask_user', **confirmation}
            messages.append({'role': 'assistant', 'content': None, 'tool_calls': [{
                'id': call_id, 'type': 'function', 'function': {'name': 'ask_user',
                    'arguments': json.dumps(confirmation, ensure_ascii=False)}}]})
            store.save_session_messages(session['id'], messages)
            store.update_turn(turn['id'], status='waiting_user',
                engine_state={'pending': pending, 'execution': execution})
            yield sse(store.append_event(session['id'], turn['id'], 'input.required', pending))
            return
        execution.pop('submission_confirmation', None)
        execution['approved_alternative'] = approved
        request += '\n[用户明确同意的替代方案：' + approved + ']'
        messages[-1]['content'] = json.dumps({'answer': reply, 'approved_alternative': approved}, ensure_ascii=False)
    reconcile_submission_state(execution, events, turn["id"])
    if (_needs_execution(str(turn.get("user_input") or "")) and not _no_new_image_work(answer)
            and not execution.get("execution_attempted") and not execution.get("images")):
        execution["continuation_required"] = True
    async for chunk in _drive(user=user, session=session, turn_id=turn["id"], messages=messages,
                              tools=tools_factory(), model=model_factory(), request=request,
                              current_request=answer,
                              selected_skill=store.turn_skill(turn['id']), execution_state=execution):
        yield chunk


def _legacy_execution(user: dict, session_id: str, turn_id: str) -> dict:
    """Upgrade already waiting turns using durable tool receipts, without new jobs."""
    from . import tools as image_tools
    state = {"images": 0, "skill_refs": [], "outputs": {}, "generated_ids": [],
             "skill_reference_generations": {}}
    calls = {}
    for event in store.list_events(session_id):
        if event.get("turn_id") != turn_id:
            continue
        payload = event.get("payload") or {}
        if event["type"] == "tool.started":
            calls[payload.get("call_id")] = payload.get("args") or {}
        if event["type"] != "tool.finished":
            continue
        result = payload.get("result") or {}
        if payload.get("tool") == "load_skill" and payload.get("ok") and result.get("name"):
            try:
                skill = image_tools._load_skill(SimpleNamespace(user=user), result["name"])
                state["skill_repair_limit"] = image_tools.self_check_repairs(skill)
            except ValueError:
                logger.warning("[agent2] cannot restore removed skill for turn %s", turn_id)
        if payload.get("tool") == "use_skill_image":
            call_args = calls.get(payload.get("call_id")) or {}
            if str(call_args.get("purpose") or "reference").strip().lower() != "inspect":
                state["skill_ref_attempted"] = True
                state["skill_refs"].extend(image["id"] for image in result.get("images", []))
        if payload.get("tool") != "generate_image":
            continue
        args = calls.get(payload.get("call_id")) or {}
        # Preflight rejects have an error but no delivery/failure list; no payment.
        if result.get("error") and not result.get("images") and not result.get("failed"):
            continue
        state["images"] += len(args.get("images") or [])
        for item in args.get("images") or []:
            ids = tuple(item.get("reference_image_ids") or args.get("reference_image_ids") or [])
            if ids:
                counts = state["skill_reference_generations"]
                counts[ids] = counts.get(ids, 0) + 1
        for image in result.get("images") or []:
            rid = image["id"]
            artifact = store.get_artifact(rid, user["id"]) or {}
            meta = artifact.get("meta") or json.loads(artifact.get("meta_json") or "{}")
            state["outputs"][rid] = {"label": artifact.get("label") or image.get("label"),
                "reference_image_ids": meta.get("reference_image_ids") or [],
                "repair_of": meta.get("repair_of"), "root_id": meta.get("root_id"),
                "submission_contract": meta.get("submission_contract") or {}}
            state["generated_ids"].append(rid)
    return snapshot(state)


def cancel_turn(turn_id: str) -> bool:
    task = _running.get(turn_id)
    if not task:
        return False
    user_cancelled.add(turn_id)
    task.cancel()
    return True


def fail_stale_turns() -> None:
    """服务启动时调用：上次进程中断的轮次标记失败并推送终态事件，前端续接时能结束等待。"""
    for row in store.fail_stale_turns(INTERRUPTED_MESSAGE):
        store.append_event(row["session_id"], row["id"], "turn.failed", {"message": INTERRUPTED_MESSAGE})
