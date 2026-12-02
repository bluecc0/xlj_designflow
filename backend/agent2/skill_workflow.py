"""Reconstruct active skill instructions and actual outputs from durable tool receipts."""
import re
from .request_intent import workflow_follow_up, workflow_restart, diagnostic_request
from .image_constraints import explicit_output_parameters


def active_context(events: list[dict], turn_id: str) -> dict:
    skills, outputs, calls = {}, [], {}
    confirmed = []
    started_turn = ''
    current = False
    for event in events:
        if current and event.get("turn_id") != turn_id:
            break
        current = current or event.get("turn_id") == turn_id
        payload = event.get("payload") or {}
        kind = event.get("type")
        if kind == "turn.started":
            selected = payload.get("skill")
            if selected or not workflow_follow_up(str(payload.get("text") or "")):
                skills, outputs, calls = {}, [], {}
                confirmed = []
                started_turn = event.get('turn_id') or ''
            elif workflow_restart(str(payload.get('text') or '')):
                outputs, confirmed = [], []
            elif not diagnostic_request(str(payload.get('text') or '')):
                confirmed = [output['id'] for output in outputs if output.get('id')]
        elif kind == 'input.answered' and workflow_restart(str(payload.get('answer') or '')):
            outputs, confirmed = [], []
        elif kind == 'input.answered' and workflow_follow_up(str(payload.get('answer') or '')) and not diagnostic_request(str(payload.get('answer') or '')):
            confirmed = [output['id'] for output in outputs if output.get('id')]
        elif kind == "tool.started":
            calls[payload.get("call_id")] = payload
        elif kind == "tool.finished" and payload.get("ok"):
            args = (calls.get(payload.get("call_id")) or {}).get("args") or {}
            result = payload.get("result") or {}
            name = args.get("name")
            if payload.get("tool") == "load_skill" and name and result.get("content"):
                skills[name] = {'name': name,
                                'content': result['content'].split('\n# 在 DesignFlow 里执行技能')[0],
                                'files': {}, 'allowed_scripts': result.get('allowed_scripts') or []}
            elif payload.get("tool") == "read_skill_file" and name in skills and result.get("content"):
                skills[name]["files"][args.get("path", "")] = result["content"]
            elif payload.get("tool") == "generate_image" and skills:
                items = args.get("images") or []
                for image in result.get("images") or []:
                    index = image.get("index", 0)
                    item = items[index] if type(index) is int and 0 <= index < len(items) else {}
                    outputs.append({"id": image.get("id"), "label": image.get("label"),
                                    "prompt": item.get("prompt", ""),
                                    "reference_image_ids": item.get("reference_image_ids") or args.get("reference_image_ids") or []})
    return {"skills": skills, "outputs": outputs, 'continued_output_ids': confirmed,
            'started_turn_id': started_turn} if skills else {}


def _consented(history: list[dict], subject: str) -> bool:
    allowed = False
    for entry in history:
        text = entry.get('text') or ''
        if re.search(r'不同意|不允许|不接受|不要替代', text):
            allowed = False
            continue
        if re.search(r'同意|接受|允许|改为|改成|只(?:要|生成|交付|做|出)', text) and re.search(subject, text):
            allowed = True
        if (re.fullmatch(r'\s*(?:可以|同意|好的?|行|接受|允许)[。！!\s]*', text)
                and re.search(subject, entry.get('answered_question') or '')):
            allowed = True
    return allowed


def check_workflow_submission(workflow: dict, history: list[dict], items: list[dict]) -> dict | None:
    """Only enforce explicit, identifiable workflow rules; never grade creative details."""
    start = workflow.get('started_turn_id')
    if start:
        boundary = next((i for i, entry in enumerate(history) if entry.get('turn_id') == start), None)
        if boundary is not None:
            history = history[boundary:]
    for skill in (workflow.get('skills') or {}).values():
        content = skill.get('content') or ''
        docs = content + '\n' + '\n'.join((skill.get('files') or {}).values())
        separate = re.search(r'每(?:一)?格(?:都)?单独生成|每(?:一)?个视角(?:都)?单独生成|每视角单独生成', docs)
        if not separate:
            continue
        collage_allowed = _consented(history, r'拼图|整页生图|一次生成整|生图.*拼版')
        if collage_allowed:
            continue
        conflicts = []
        for index, item in enumerate(items):
            clauses = re.split(r'[，,。；;\n]', item.get('prompt') or '')
            positive = [c for c in clauses if not re.search(r"不要|不能|禁止|避免|不做|不生成|do not|don.t|without|avoid|\bno\b|\bnot\b", c, re.I)]
            if any(re.search(r'拼版|拼图|collage|montage|(?:[2-9二三四五六七八九多])\s*格|'
                             r'(?:[2-9]|two|three|four|five|six|seven|eight|nine|multi)[- ]*(?:panels?|frames?|views?)', c, re.I) for c in positive):
                conflicts.append({'index': index, 'reason': '已加载技能明确要求每格单独生成，不能用一次生成整页拼图代替。'})
        if conflicts:
            return {'error': '提交违反技能明确的逐图流程，尚未付费提交。', 'submission_conflicts': conflicts}
        assembly_scripts = [p for p in re.findall(r'scripts/[A-Za-z0-9_./-]+\.py', content)
                            if re.search(r'assembl|compos|layout', p, re.I)]
        if (re.search(r'拼版|拼接|排版', content) and assembly_scripts
                and not set(assembly_scripts) <= set(skill.get('allowed_scripts') or [])
                and not _consented(history, r'单图|单张|不.*拼版|不.*拼接')
                and not any(re.search(r'只(?:要|做|生成).{0,8}(?:A1|定像|定脸)', e.get('text') or '') for e in history)):
            return {'error': '无法自动拼版；尚未获用户同意改变交付物，未提交图片任务。',
                    'clarification': {'question': '当前平台无法自动完成该技能的脚本拼版。是否同意仅按原要求逐张生成并交付单图，不自动拼版？不同意则暂停。',
                        'options': ['同意仅交付单图，不自动拼版', '暂停，保留原要求']}}
        # Numbered first-stage declarations are unambiguous; other skill prose
        # remains guidance instead of being guessed into mandatory dependencies.
        first = re.search(r'^\s*1\.\s+\*\*((?:[A-Z]\d+)\s+[^*\n]+)\*\*[^\n]*(?:先做|先生成|先出)', content, re.M)
        if not first or not re.search(r'(?:后面所有|后续|其余)[^。\n]{0,60}(?:原图|参考)', content):
            continue
        title = re.split(r'[（(]', first[1])[0].strip()
        code, name = title.split(None, 1)
        def is_first(label):
            label = label or ''
            prefix = re.match(r'^\s*([A-Z]\d+)', label)
            if prefix:
                return prefix[1] == code
            return name in label or bool(re.fullmatch(r'\s*(?:正面)?(?:头像)?(?:定像|定脸)(?:照|图)?\s*', label))
        anchors = [output for output in workflow.get('outputs') or [] if is_first(output.get('label')) and output.get('id')]
        for index, item in enumerate(items):
            if is_first(item.get('label')):
                ratio = re.search(r'(\d+\s*:\s*\d+)', first[1])
                actual = item.get('aspect_ratio')
                approved_ratio = explicit_output_parameters([{'text': e.get('text') or ''} for e in history]).get('aspect_ratio')
                if ratio and actual and actual != ratio[1].replace(' ', '') and approved_ratio != actual:
                    return {'error': '技能规定的首图比例不能自行替换，尚未提交任务。',
                            'clarification': {'question': f'技能首图规定比例为{ratio[1]}，当前拟改用{actual}。是否同意这个比例变更？',
                                'options': [f'允许改用{actual}', '暂停，保留原要求']}}
                continue
            prefix = re.match(r'^\s*([A-Z])\d+', item.get('label') or '')
            if not prefix or prefix[1] != code[0]:
                continue
            if not anchors:
                conflicts.append({'index': index, 'reason': f'技能要求先生成{title}，当前没有该前置产物的成功记录。'})
                continue
            ids = set(item.get('reference_image_ids') or [])
            if not any(anchor['id'] in ids and set(anchor.get('reference_image_ids') or []) <= ids for anchor in anchors):
                conflicts.append({'index': index, 'reason': f'后续视角必须实际引用已成功生成的{title}和它的原始参考图，不能只在提示词中描述。'})
        if conflicts:
            return {'error': '提交缺少技能明确的前置步骤或参考图，尚未付费提交。', 'submission_conflicts': conflicts}
    return None
