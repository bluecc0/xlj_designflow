"""Reconstruct active skill instructions and actual outputs from durable tool receipts."""
from .request_intent import workflow_follow_up, workflow_restart, diagnostic_request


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
