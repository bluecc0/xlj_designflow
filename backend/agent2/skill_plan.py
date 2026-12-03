"""Event-backed skill plans: explicit consent, output receipts and read-only checks."""
from __future__ import annotations

import json
import re
import uuid

from . import store
from .request_intent import diagnostic_request, workflow_follow_up


def project(events: list[dict]) -> dict | None:
    plan = None
    calls = {}
    pending = None
    for event in events:
        p = event.get('payload') or {}
        kind = event.get('type')
        if kind == 'workflow.planned':
            plan = {**p, 'approved': False, 'paused': False, 'complete': False,
                    'outputs': dict(p.get('retained_outputs') or {}), 'inspections': dict(p.get('retained_inspections') or {}),
                    'confirmed': list(p.get('retained_confirmed') or []), 'reserved': {}}
            plan['constraints'] = p.get('constraints') or p.get('appearance') or ''
            plan['steps'] = [{**s, 'inspect': s.get('inspect', True)} for s in plan['steps']]
        if plan is None:
            continue
        if kind == 'tool.started':
            calls[p.get('call_id')] = p
        elif kind == 'input.required':
            pending = p
        elif kind == 'input.answered':
            # Approval is recorded separately by the service, never inferred
            # from model text or from an unrelated historical "yes".
            pending = None
        elif p.get('workflow_id') == plan['id']:
            if kind in {'workflow.approved', 'workflow.ready'}:
                plan['approved'] = True
            elif kind == 'workflow.confirmed':
                if p.get('step_id') not in plan['confirmed']:
                    plan['confirmed'].append(p.get('step_id'))
            elif kind == 'workflow.paused':
                plan['paused'] = True
            elif kind == 'workflow.resumed':
                plan['paused'] = False
            elif kind == 'workflow.reserved':
                for step_id in p['step_ids']:
                    plan['reserved'][step_id] = p['call_id']
            elif kind == 'workflow.completed':
                plan['complete'] = True
            elif kind == 'workflow.checked' and any(i.get('id') == p.get('output_id') for i in plan['outputs'].values()):
                plan['inspections'][p['output_id']] = p['result']
        if kind == 'tool.finished':
            call = calls.get(p.get('call_id')) or {}
            args = call.get('args') or {}
            result = p.get('result') or {}
            if p.get('tool') == 'generate_image':
                items = args.get('images') or []
                for image in result.get('images') or []:
                    index = image.get('index', 0)
                    if type(index) is not int or not 0 <= index < len(items):
                        continue
                    step_id = items[index].get('plan_step_id')
                    if step_id in plan['reserved'] and plan['reserved'][step_id] == p.get('call_id'):
                        plan['outputs'][step_id] = image
            elif p.get('tool') == 'analyze_image':
                output_id = args.get('image_id')
                if output_id and any(i.get('id') == output_id for i in plan['outputs'].values()):
                    plan['inspections'][output_id] = result
        elif kind == 'artifact.created':
            image = p.get('artifact') or {}
            if image.get('workflow_id') == plan['id'] and image.get('plan_step_id') in plan['reserved']:
                plan['outputs'][image['plan_step_id']] = image
    if plan is not None:
        plan['pending'] = pending if pending and pending.get('workflow_id') == plan['id'] else None
    return plan


def current(ctx) -> dict | None:
    plan = project(store.list_events(ctx.session_id))
    if plan and ctx.state.get('workflow_id') == plan['id']:
        return plan
    return None


def related(plan: dict | None, request: str, selected: str = '', turn_id: str = '') -> bool:
    if not plan or plan.get('complete'):
        return False
    return (selected == plan['skill'] or turn_id == plan.get('origin_turn_id')
            or workflow_follow_up(request) or bool(plan.get('pending') and
                re.fullmatch(r'\s*(?:按计划执行|确认继续|接受当前结果继续|可以|好的?|同意|继续)[。！!\s]*', request)))


def validate(args: dict) -> dict:
    args = {**args, 'constraints': args.get('constraints') or args.get('appearance') or ''}
    steps = args.get('steps')
    if not isinstance(steps, list) or not steps:
        raise ValueError('计划必须列出实际交付的全部单图步骤')
    if type(args.get('needs_confirmation')) is not bool:
        raise ValueError('必须明确是否仍有用户待决策事项，不能默认添加确认')
    for name in ['scope', 'constraints']:
        if not isinstance(args.get(name), str) or not args[name].strip() or len(args[name]) > 400:
            raise ValueError('必须明确交付范围及执行约束，不能隐藏替代方案')
    ids = set()
    normalized = []
    for step in steps:
        sid = step.get('id') if isinstance(step, dict) else None
        if not isinstance(sid, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,40}', sid) or sid in ids:
            raise ValueError('步骤ID必须唯一')
        if not isinstance(step.get('label'), str) or not step['label'].strip() or len(step['label']) > 100:
            raise ValueError('每步必须有明确的中文交付名称')
        deps = step.get('depends_on') or []
        if not isinstance(deps, list) or any(dep not in ids for dep in deps):
            raise ValueError('前置依赖只能引用计划中更早的步骤，不能形成循环')
        if type(step.get('inspect')) is not bool or type(step.get('confirm')) is not bool:
            raise ValueError('每步必须明确技能或用户是否要求inspect和confirm，不得默认新增检查或确认')
        from .tools import ASPECT_RATIOS
        if step.get('aspect_ratio') not in ASPECT_RATIOS or step['aspect_ratio'] == 'auto':
            raise ValueError('计划必须明确每步支持的比例，不能使用auto或静默换比例')
        normalized.append({'id': sid, 'label': step['label'].strip(), 'depends_on': deps,
                           'aspect_ratio': step['aspect_ratio'], 'confirm': bool(step.get('confirm')),
                           'inspect': step['inspect']})
        ids.add(sid)
    refs = args.get('reference_image_ids') or []
    if not isinstance(refs, list) or any(not isinstance(r, str) for r in refs) or len(refs) != len(set(refs)):
        raise ValueError('原始参考图必须使用唯一的真实图片ID')
    limitations = args.get('limitations') or []
    if not isinstance(limitations, list) or any(not isinstance(x, str) or len(x) > 400 for x in limitations):
        raise ValueError('能力限制必须明确描述，不得伪装成已支持的功能')
    return {'scope': args['scope'].strip(), 'constraints': args['constraints'].strip(),
            'steps': normalized, 'reference_image_ids': refs, 'limitations': limitations,
            'needs_confirmation': bool(args.get('needs_confirmation', True) or limitations),
            'delivery_note': str(args.get('delivery_note') or '')[:400]}


def approval_question(plan: dict) -> dict:
    labels = '、'.join(step['label'] + '(' + step['aspect_ratio'] + ')' for step in plan['steps'])
    retained = len(plan.get('retained_outputs') or {})
    revisions = len(plan.get('replaces') or [])
    checkpoints = '、'.join(s['label'] for s in plan['steps'] if s['confirm'])
    checks = sum(s.get('inspect', True) for s in plan['steps'])
    return {'question': f"本次计划：{plan['scope']}，共{len(plan['steps'])}张单图（{labels}）。"
            + (f'已有{retained}张沿用，本次另生成{len(plan["steps"])-retained}张，其中{revisions}张属于重做，原图保留。' if retained or revisions else '') +
            f"执行约束：{plan['constraints']}。" + (f'按技能执行{checks}项只读核查；' if checks else '')
            + ('需要确认后继续的步骤：' + checkpoints + '。' if checkpoints else '')
            + ('尚需你同意的限制或替代方案：' + '；'.join(plan.get('limitations') or []) + '。' if plan.get('limitations') else '')
            + plan.get('delivery_note', '') + '不会自动增加付费返修。是否按此计划执行？',
            'options': ['按计划执行', '修改计划', '暂停'],
            'workflow_id': plan['id'], 'workflow_action': 'approve_plan'}


async def declare(ctx, args: dict) -> dict:
    from .tools import _load_skill
    name = str(args.get('name') or '')
    _load_skill(ctx, name)
    if ctx.state.get('skill_repair_limit', 0):
        return {'summary': '该流程使用技能自检与脚本执行机制；按技能检查，反馈偏差后由用户决定是否返修，不自动付费重做。',
                'recording': 'existing_authorized_executor'}
    old = current(ctx)
    if old and any(sid not in old['outputs'] for sid in old['reserved']):
        return {'error': '旧计划存在已提交但尚无结果的步骤，不能通过改计划重复提交；先核对原任务状态。'}
    plan = {'id': uuid.uuid4().hex, 'skill': name, 'origin_turn_id': ctx.turn_id, **validate(args)}
    if old and old.get('outputs'):
        replace = set(args.get('replace_step_ids') or [])
        old_steps = {s['id']: s for s in old['steps']}
        if not replace <= old_steps.keys():
            return {'error': '返修步骤必须来自原计划，不能编造步骤ID'}
        changed = True
        while changed:
            expanded = replace | {s['id'] for s in old['steps'] if set(s['depends_on']) & replace}
            changed = expanded != replace
            replace = expanded
        retained = {}
        for step in plan['steps']:
            sid = step['id']
            if sid in old['outputs'] and sid not in replace:
                if old_steps.get(sid) != step or old['constraints'] != plan['constraints'] or old['reference_image_ids'] != plan['reference_image_ids']:
                    return {'error': '不能改名或修改已生成步骤来掩盖返修；请在replace_step_ids列出需重做项，平台会重新请求用户批准费用。'}
                retained[sid] = old['outputs'][sid]
        plan.update(retained_outputs=retained,
                    retained_inspections={i['id']: old['inspections'][i['id']] for i in retained.values() if i['id'] in old['inspections']},
                    retained_confirmed=[sid for sid in old['confirmed'] if sid in retained],
                    replaces=[sid for sid in replace if sid in old['outputs']], supersedes=old['id'])
    from .skill_workflow import active_context
    plan['skill_context'] = active_context(store.list_events(ctx.session_id), ctx.turn_id)
    uploads = []
    for event in store.list_events(ctx.session_id):
        if event.get('turn_id') == ctx.turn_id and event.get('type') in {'turn.started', 'input.answered'}:
            uploads.extend(u['id'] for u in (event.get('payload') or {}).get('uploads', []) if u.get('kind') != 'table')
    if len(set(uploads)) == 1 and not set(uploads) <= set(plan['reference_image_ids']):
        return {'error': '不能在计划中丢弃本轮唯一的用户参考图，请保留原图后再确认计划。'}
    for rid in plan['reference_image_ids']:
        artifact = store.get_artifact(rid, ctx.user['id'])
        if not artifact or artifact['session_id'] != ctx.session_id or artifact['kind'] == 'file':
            return {'error': '计划只能使用本用户、本会话已登记的图片，不能引用其他会话或用户'}
    await ctx.emit('workflow.planned', plan)
    ctx.state['workflow_id'] = plan['id']
    result = {'workflow_id': plan['id'], 'summary': f"{plan['scope']}，{len(plan['steps'])}张单图"}
    if plan['needs_confirmation'] or plan.get('replaces'):
        result['clarification'] = approval_question(plan)
    else:
        await ctx.emit('workflow.ready', {'workflow_id': plan['id'], 'basis': 'clear_request_no_new_decision'})
    return result


def answer_action(pending: dict, answer: str) -> str:
    if not pending.get('workflow_id'):
        return ''
    if re.search(r'^\s*(?:修改|调整)', answer):
        return 'edit'
    if re.search(r'^\s*(?:暂停|停止|取消|不同意|不接受|不允许)', answer):
        return 'pause'
    if pending.get('workflow_action') == 'approve_plan':
        if re.fullmatch(r'\s*(?:按计划执行|同意|可以|好的?|允许|接受)[。！!\s]*', answer):
            return 'approve'
    elif pending.get('workflow_action') == 'confirm_step':
        if re.fullmatch(r'\s*(?:确认继续|接受当前结果继续|继续生成吧|继续|可以|好的?|确认)[。！!\s]*', answer):
            return 'confirm'
    elif pending.get('workflow_action') == 'continue_plan':
        if re.fullmatch(r'\s*(?:继续执行计划|继续生成吧|继续|可以|好的?)[。！!\s]*', answer):
            return 'resume'
    return 'explain'


async def record_answer(session_id: str, turn_id: str, pending: dict, answer: str) -> str:
    action = answer_action(pending, answer)
    plan = project(store.list_events(session_id))
    if not plan or pending.get('workflow_id') != plan['id']:
        return ''
    payload = {'workflow_id': plan['id']}
    if action == 'approve':
        store.append_event(session_id, turn_id, 'workflow.approved', payload)
    elif action == 'confirm':
        payload.update(step_id=pending['workflow_step_id'], output_id=pending['workflow_output_id'])
        if (plan['outputs'].get(payload['step_id']) or {}).get('id') != payload['output_id']:
            return 'explain'
        store.append_event(session_id, turn_id, 'workflow.confirmed', payload)
    elif action == 'pause':
        store.append_event(session_id, turn_id, 'workflow.paused', payload)
    elif action == 'edit':
        store.append_event(session_id, turn_id, 'workflow.paused', {**payload, 'reason': 'user_requested_changes'})
    elif action == 'resume':
        store.append_event(session_id, turn_id, 'workflow.resumed', payload)
    return action


def submission(ctx, items: list[dict], workflow_context: dict) -> dict | None:
    plan = current(ctx)
    if not plan:
        return None
    if not plan['approved']:
        return {'error': '执行计划尚未获用户同意，未提交图片任务。', 'clarification': approval_question(plan)}
    if plan['paused']:
        return {'error': '此计划已暂停，不能未经用户允许继续执行。'}
    steps = {s['id']: s for s in plan['steps']}
    proposed = set()
    for item in items:
        sid = item.get('plan_step_id')
        if sid not in steps or sid in proposed:
            return {'error': '每张必须填写计划内唯一的plan_step_id，不能增项、重复或省略步骤标识。'}
        proposed.add(sid)
        if sid in plan['reserved'] or sid in plan['outputs']:
            return {'error': f"{steps[sid]['label']}已有提交或产物记录，不得重复生成；需返修时必须先另行征求用户同意。"}
        ids = set(item.get('reference_image_ids') or [])
        if not set(plan['reference_image_ids']) <= ids:
            return {'error': '每张都必须携带计划确认的原始参考图，不能在后续镜头中丢掉原图。'}
        if item.get('aspect_ratio') != steps[sid]['aspect_ratio']:
            return {'error': '本次比例与用户已确认计划不一致，请修正参数；确需替代时先取得同意。'}
        for dep in steps[sid]['depends_on']:
            out = plan['outputs'].get(dep) or {}
            if not out.get('id') or (steps[dep].get('inspect', True) and not plan['inspections'].get(out['id'])):
                return {'error': '前置步骤尚未生成并核查，不得提前执行依赖步骤。'}
            if steps[dep]['confirm'] and dep not in plan['confirmed']:
                return {'error': '前置步骤尚未按声明得到用户确认，不能提前执行依赖步骤。'}
            if steps[dep].get('inspect', True) and plan['inspections'][out['id']].get('status') == 'fail' and dep not in plan['confirmed']:
                return {'error': '前置图的核查有待确认，必须等用户接受当前结果或明确调整方案，不能自行继续。'}
            if out['id'] not in ids:
                return {'error': '必须实际传入前置步骤的产物ID，不能只在提示词里描述引用。'}
    return None


async def reserve(ctx, items: list[dict]) -> None:
    plan = current(ctx)
    if plan:
        await ctx.emit('workflow.reserved', {'workflow_id': plan['id'], 'call_id': ctx.call_id,
                                           'step_ids': [item['plan_step_id'] for item in items]})


def summary(plan: dict) -> str:
    done = [s['label'] for s in plan['steps'] if s['id'] in plan['outputs']]
    missing = [s['label'] for s in plan['steps'] if s['id'] not in plan['outputs']]
    return f"计划共{len(plan['steps'])}张，已生成{len(done)}张。" + ('未完成：' + '、'.join(missing) + '。' if missing else '计划内图片已生成。' + str(plan.get('delivery_note') or ''))


def delivery_text(plan: dict) -> str:
    required = {s['id'] for s in plan['steps'] if s.get('inspect', True)}
    uncertain = sum((plan['inspections'].get(image['id']) or {}).get('status') != 'pass'
                    for sid, image in plan['outputs'].items() if sid in required)
    return summary(plan) + (f'其中{uncertain}张核查仍有待确认事项，请结合图片查看；未自动付费返修。' if uncertain
                            else ('技能要求的核查未发现明确偏差。' if required else ''))


async def advance(ctx_base: dict, tools: dict, messages: list, emit) -> dict | None:
    """Inspect once and return a real confirmation, without automatic paid repairs."""
    if not ctx_base['state'].get('workflow_id') or diagnostic_request(ctx_base['state'].get('current_request', ctx_base['state'].get('request', ''))):
        return None
    from types import SimpleNamespace
    from .engine import _run_tool
    ctx = SimpleNamespace(**ctx_base)
    plan = current(ctx)
    if not plan or plan.get('paused') or plan.get('complete'):
        return None
    if not plan['approved']:
        return approval_question(plan)
    for step in plan['steps']:
        image = plan['outputs'].get(step['id'])
        if not image:
            continue
        if not step.get('inspect', True):
            check = {'status': 'not_required'}
            if not step['confirm'] or step['id'] in plan['confirmed']:
                continue
        elif image['id'] not in plan['inspections']:
            call_id = 'inspect_' + uuid.uuid4().hex
            deps = [plan['outputs'][dep]['id'] for dep in step['depends_on'] if dep in plan['outputs']]
            args = {'image_id': image['id'], 'reference_image_ids': list(dict.fromkeys(plan['reference_image_ids'] + deps)),
                    'question': '按技能及用户要求核查当前这张图：' + step['label'] + '。执行约束：' + plan['constraints']
                    + '。只比较可见的人物身份、服装、发型、角度、构图和光线；无法判断如实说明，不评分、不触发重绘。'}
            call = {'id': call_id, 'name': 'analyze_image', 'arguments': json.dumps(args, ensure_ascii=False)}
            messages.append({'role': 'assistant', 'content': None, 'tool_calls': [{'id': call_id, 'type': 'function',
                'function': {'name': 'analyze_image', 'arguments': call['arguments']}}]})
            result = await _run_tool(tools.get('analyze_image'), 'analyze_image', call, ctx_base, emit)
            messages.append({'role': 'tool', 'tool_call_id': call_id, 'content': result})
            await emit('workflow.checked', {'workflow_id': plan['id'], 'step_id': step['id'],
                                           'output_id': image['id'], 'result': json.loads(result)})
            plan = current(ctx)
        check = (plan['inspections'].get(image['id']) or {}) if step.get('inspect', True) else {'status': 'not_required', 'analysis': '此步骤由用户或技能要求确认，不额外增加自动核查。'}
        needs_ack = step['confirm'] or check.get('status') == 'fail'
        if needs_ack and step['id'] not in plan['confirmed']:
            evidence = str(check.get('analysis') or check.get('error') or '本次检查未完成，不能当作已通过。')[:300]
            return {'question': f"已生成{step['label']}。核查结果：{evidence}。"
                    '请确认是否保留当前图并继续；本平台不会自动付费返修。' + summary(plan),
                    'options': ['确认继续' if check.get('status') in {'pass', 'not_required'} else '接受当前结果继续', '调整这张图', '暂停'],
                    'workflow_id': plan['id'], 'workflow_action': 'confirm_step',
                    'workflow_step_id': step['id'], 'workflow_output_id': image['id']}
    if len(plan['outputs']) == len(plan['steps']):
        await emit('workflow.completed', {'workflow_id': plan['id']})
    return None
