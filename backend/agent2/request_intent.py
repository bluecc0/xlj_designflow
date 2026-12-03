"""Conservative distinctions between investigating prior work and authorizing new work."""
import re


_DIAGNOSIS = re.compile(
    r"(?:查|找|排查|分析|解释|核对|检查).{0,10}(?:原因|问题|流程|记录|链路)|"
    r"为什么|怎么回事|是不是.{0,12}(?:更新|调用|执行)|是否.{0,8}(?:更新|调用)", re.I)
_COMMAND = re.compile(
    r"^(?:(?:请|帮我|麻烦|那就|现在|赶紧|然后|并且|并|再|先)\s*)*"
    r"(?:返修|重画|修一下|改一下|重新(?:生成|做|出图)|重做|生成|出图|继续(?:生成|做|出图)|"
    r"(?:修复|改好).{0,12}(?:生成|出图)|按.{0,25}(?:重新生成|重做|出图))", re.I)
_FOLLOW_UP = re.compile(r"^\s*(?:请|那就|先)?(?:继续|重新开始|从头开始|重来|按刚才|按之前)")


def diagnostic_request(text: str) -> bool:
    if not _DIAGNOSIS.search(text or ""):
        return False
    # A follow-up imperative is new authorization, unlike quoted historical work.
    clauses = re.split(r"[。！？?；;，,\n]", text or "")
    return not any(_COMMAND.search(clause.strip()) for clause in clauses)


def workflow_follow_up(text: str) -> bool:
    return bool(_FOLLOW_UP.search(text or "")) or diagnostic_request(text)


def workflow_restart(text: str) -> bool:
    return bool(re.search(r'^\s*(?:请|那就|先)?(?:重新开始|从头开始|重来)', text or ''))
