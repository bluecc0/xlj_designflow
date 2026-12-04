"""User-owned repair decisions; inspections and skill text never authorize payment."""
from __future__ import annotations

import re

from . import store
from .image_constraints import requested_image_count
from .request_intent import diagnostic_request


def current_request(state: dict) -> str:
    return str(state.get('current_request', state.get('request')) or '')


def explicit_repair(text: str) -> bool:
    if diagnostic_request(text) or re.search(r'(?:不要|不需要|不用|别|不)(?:再|自动)?(?:返修|重做|重新生成)|^\s*(?:暂停|停止|取消)', text):
        return False
    # Standing permission is not permission for an autonomous repair loop.
    if re.search(r'自动|以后|今后|每次|一直|直到', text):
        return False
    text = '，'.join(clause for clause in re.split(r'[，,。；;\n]', text)
                    if not re.search(r'(?:不要|不用|别|不需要|不)(?:再)?(?:改|修改|调整|增加|减少|去掉|移除)', clause))
    return bool(re.search(r'返修|重做|重新(?:生成|做|出)|重生|修改|修正|调整|优化|修复|整理|改成|换成|[修改]一下|'
                          r'改第?[一二三四五六七八九十两\d]+张|(?:都|全部)改|'
                          r'(?:再|更|稍微|有点|太).{0,12}(?:一点|一些|点儿)|'
                          r'(?:增加|加多|减少|去掉|移除|删掉|挪动|上移|下移|左移|右移)', text))


def question(outputs: dict, ids: list[str], inspections: dict) -> dict:
    details = []
    for rid in ids:
        name = outputs[rid].get('label') or '这张图'
        check = inspections.get(rid) or {}
        evidence = str(check.get('analysis') or '是否需要调整，请以你的判断为准。')[:240]
        details.append(f'「{name}」：{evidence}')
    return {'question': '；'.join(details) + '。是否返修？返修会新建生图任务，原图会保留；不返修也可以保留结果继续。',
            'options': ['返修这些图片' if len(ids) > 1 else '返修这张图', '保留当前结果，继续后续步骤'],
            'confirmation_type': 'repair', 'repair_image_ids': ids}


def latest_action(ctx) -> tuple[str, str, dict]:
    pending = {}
    latest = None
    candidates = []
    for index, event in enumerate(store.list_events(ctx.session_id)):
        payload = event.get('payload') or {}
        if event.get('type') == 'tool.finished' and payload.get('tool') == 'generate_image':
            images = (payload.get('result') or {}).get('images') or []
            if images:
                candidates = [image['id'] for image in sorted(images, key=lambda image: image.get('index', 0))
                              if image.get('id')]
        if event.get('turn_id') != ctx.turn_id:
            continue
        if event.get('type') == 'input.required':
            pending = {**payload, '_repair_candidates': list(candidates),
                       '_repair_selection': bool(re.search(r'(?:改|调整|返修|重做).{0,16}哪',
                                                          str(payload.get('question') or '')))}
        elif event.get('type') in {'turn.started', 'input.answered'}:
            text = str(payload.get('text') or payload.get('answer') or '')
            context = pending if event['type'] == 'input.answered' else {'_repair_candidates': list(candidates)}
            latest = (str(event.get('seq', index)), text, context)
            pending = {}
    return latest or ('request', current_request(ctx.state), {})


def selected_repairs(text: str, pending: dict) -> set[str] | None:
    """Bind ordinal choices to the batch visible when the question was asked."""
    if diagnostic_request(text) or not (explicit_repair(text) or pending.get('_repair_selection')):
        return None
    candidates = pending.get('_repair_candidates') or []
    clauses = re.split(r'[，,。；;\n]', text)
    excluded = [clause for clause in clauses
                if re.search(r'(?:不要|不用|别|不需要|不)(?:再)?(?:改|修改|调整|返修)', clause)]
    text = '，'.join(clause for clause in clauses if clause not in excluded)
    if re.fullmatch(r'\s*(?:两张|全部|所有)?(?:都改|都调整|都返修)[。！!\s]*', text):
        return set(candidates)
    numbers = re.findall(r'第([一二三四五六七八九十两]|[1-9][0-9]*)张', text)
    if not numbers:
        return set() if any(re.search(r'第[一二三四五六七八九十两\d]+张', clause) for clause in excluded) else None
    digits = dict(zip('一二三四五六七八九十', range(1, 11)), 两=2)
    indexes = [int(n) if n.isdigit() else digits[n] for n in numbers]
    if any(n > len(candidates) for n in indexes):
        return set()
    return {candidates[n - 1] for n in indexes}


def check(ctx, items: list[dict], outputs: dict) -> dict | None:
    repairs = [item for item in items if item.get('repair_of')]
    if not repairs:
        return None
    token, text, pending = latest_action(ctx)
    granted = pending.get('repair_image_ids') or []
    options = pending.get('options') or []
    accepted = bool(granted and (text in options[:1] or re.fullmatch(r'\s*(?:同意|可以|好的?|确认)[。！!\s]*', text)))
    requested = explicit_repair(text)
    selected = selected_repairs(text, pending)
    roots = {value.get('root_id') or rid for rid, value in outputs.items()}
    named_output = any(rid in text or bool(value.get('label') and value['label'] in text)
                       for rid, value in outputs.items())
    latest_id = next(reversed(outputs), '')
    latest_root = (outputs.get(latest_id) or {}).get('root_id') or latest_id
    used = ctx.state.get('repair_actions_used') or {}
    proposed = {}
    for item in repairs:
        rid = item['repair_of']
        parent = outputs[rid]
        root = parent.get('root_id') or rid
        label = parent.get('label') or ''
        named = rid in text or root in text or bool(label and label in text)
        scoped = accepted and (rid in granted or root in granted)
        scoped = scoped or (requested and (named or len(roots) == 1 or (not named_output and root == latest_root)
                                           or bool(re.search(r'全部|所有|都返修|都重做', text))))
        if selected is not None:
            scoped = rid in selected
        key = token + ':' + root
        proposed[key] = proposed.get(key, 0) + 1
        allowance = requested_image_count(text) or 1
        if not scoped or used.get(key, 0) + proposed[key] > allowance:
            return {'error': '检查结果或技能规则不授权自动返修；需要用户明确选择要调整的图片后才会提交。',
                    'clarification': question(outputs, list(dict.fromkeys(i['repair_of'] for i in repairs)),
                                              ctx.state.get('inspections') or {})}
        item['_repair_action'] = key
    return None


def reserve(state: dict, items: list[dict]) -> None:
    used = state.setdefault('repair_actions_used', {})
    for item in items:
        if item.get('_repair_action'):
            key = item['_repair_action']
            used[key] = used.get(key, 0) + 1
