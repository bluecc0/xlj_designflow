"""技能白名单：给经过审核的系统技能开放额外能力。

普通技能只会被读取；列在 skill_whitelist.json 里的系统技能（管理员放在 AGENT_SKILL_PATHS 目录中的技能）
可以额外：
- 运行它声明过的 Python 脚本（查询、检查类的只读脚本），由 Agent 通过 run_skill_script 调用；
- 出图后按技能的检查项自检，并有限次数地针对性返修。

用户自己上传的技能永远不在白名单范围内，脚本一律不执行。
能写入技能目录（例如共享盘）的人，等同于能在服务器上运行这些脚本，请只把可信的人加入维护名单。
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path, PurePosixPath

from .agent_skill_loader import SKILL_CONTEXT_MAX_CHARS, AgentSkill
from .config import settings

SCRIPT_TIMEOUT_SECONDS = 30
MAX_SCRIPT_ARGS = 40
MAX_ARG_CHARS = 2000
MAX_INPUT_CHARS = 50_000
INPUT_FILE_PLACEHOLDER = "{input_file}"
OUTPUT_FILE_PLACEHOLDER = "{output_file}"
DEFAULT_MAX_REPAIRS = 2

_IMAGE_FILE_SUFFIXES = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif", ".tif", ".tiff"}
_IMAGE_INPUT_FLAGS = frozenset({
    "--hero", "--head-front", "--head-left", "--head-right", "--head-profile",
    "--full-front", "--full-side", "--full-back", "--views",
    "--in", "--input", "--image", "--images",
})
_ABS_OR_DRIVE_RE = re.compile(r"^(?:[A-Za-z]:[/\\]|/|\\\\|~[/\\])")


def _is_output_flag(flag: str) -> bool:
    return flag in {"--out", "-o"}


def _is_ambiguous_out_prefix(token: str) -> bool:
    """拦截 Python argparse 默认允许的 --ou / --o=... 前缀缩写，防止绕过输出重定向。"""
    if not token.startswith("--"):
        return False
    name = token.split("=", 1)[0]
    return name != "--out" and "--out".startswith(name) and len(name) >= 3


def _is_image_input_flag(flag: str) -> bool:
    if flag in _IMAGE_INPUT_FLAGS:
        return True
    return flag.startswith("--") and flag.endswith(("-front", "-side", "-back", "-left", "-right", "-profile", "-image", "-img"))


def _is_allowed_skill_local_file(raw: str, root: Path) -> bool:
    try:
        candidate = (root / raw).resolve()
    except OSError:
        return False
    return candidate.is_relative_to(root) and candidate.is_file()


def _looks_like_external_path(raw: str, root: Path) -> bool:
    """判断非鉴权参数是否试图传入本地文件系统路径（不误伤如 89/67/92 这类三围字符串）。"""
    if not raw:
        return False
    if _ABS_OR_DRIVE_RE.match(raw) or ".." in Path(raw).parts:
        return True
    if Path(raw).suffix.lower() in _IMAGE_FILE_SUFFIXES:
        return not _is_allowed_skill_local_file(raw, root)
    if ("/" in raw or "\\" in raw) and not re.fullmatch(r"\d+(?:/\d+)+", raw):
        try:
            p = Path(raw)
            if p.exists() or (root / raw).exists():
                return not _is_allowed_skill_local_file(raw, root)
        except OSError:
            pass
    return False


def _whitelist_path() -> Path:
    return Path(os.getenv("SKILL_WHITELIST_PATH") or settings.root_dir / "skill_whitelist.json")


def load_whitelist() -> dict[str, dict]:
    """每次读取：管理员改了白名单不用重启。文件不存在或格式不对时视为空白名单。"""
    try:
        data = json.loads(_whitelist_path().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    skills = data.get("skills") if isinstance(data, dict) else None
    return {str(k): v for k, v in skills.items() if isinstance(v, dict)} if isinstance(skills, dict) else {}


def whitelist_entry(skill: AgentSkill) -> dict | None:
    """只有系统技能能命中白名单；用户上传的同名技能不行。"""
    if skill.scope != "system":
        return None
    return load_whitelist().get(skill.name)


def allowed_scripts(skill: AgentSkill) -> list[str]:
    entry = whitelist_entry(skill) or {}
    scripts = entry.get("scripts") if isinstance(entry.get("scripts"), list) else []
    return [PurePosixPath(str(item).strip().lstrip("/")).as_posix() for item in scripts if str(item).strip()]


def image_output_scripts(skill: AgentSkill) -> list[str]:
    """返回白名单中声明允许输出成品图的脚本（必须是 allowed_scripts 的子集）。"""
    entry = whitelist_entry(skill) or {}
    scripts = entry.get("image_output_scripts") if isinstance(entry.get("image_output_scripts"), list) else []
    allowed = set(allowed_scripts(skill))
    out: list[str] = []
    for item in scripts:
        rel = PurePosixPath(str(item).strip().lstrip("/")).as_posix()
        if rel and rel in allowed and rel not in out:
            out.append(rel)
    return out


def self_check_repairs(skill: AgentSkill) -> int:
    """开启出图后自检时返回每张图最多返修次数，未开启返回 0。"""
    entry = whitelist_entry(skill) or {}
    policy = entry.get("self_check")
    if not isinstance(policy, dict) or not policy.get("enabled", True):
        return 0
    try:
        return max(0, min(3, int(policy.get("max_repairs", DEFAULT_MAX_REPAIRS))))
    except (TypeError, ValueError):
        return DEFAULT_MAX_REPAIRS


def _relativize(text: str, root: Path, extra_roots: list[Path]) -> str:
    """脚本输出里的技能目录绝对路径换成相对路径，Agent 才能直接交给 use_skill_image。"""
    for base in [root, *extra_roots]:
        for form in {str(base), base.as_posix(), str(base).replace("/", "\\")}:
            if form:
                text = text.replace(form.rstrip("/\\") + "/", "").replace(form.rstrip("/\\") + "\\", "")
    return text


def run_skill_script(
    skill: AgentSkill,
    script: str,
    args: list | None = None,
    input_text: str | None = None,
    *,
    image_paths: dict[str, Path] | None = None,
    output_path: Path | None = None,
) -> dict:
    """运行白名单技能声明过的脚本，返回 {exit_code, output, truncated[, output_file]} 或 {error}。"""
    if whitelist_entry(skill) is None:
        return {"error": "这个技能不在白名单里，不能运行脚本；按技能里的说明读数据文件自己完成"}
    rel = PurePosixPath(str(script or "").strip().lstrip("/").replace("\\", "/")).as_posix()
    allowed = allowed_scripts(skill)
    if rel not in allowed:
        return {"error": f"不能运行 {rel}，这个技能只允许运行：" + "、".join(allowed)}
    root = skill.source_path.resolve()
    path = (root / rel).resolve()
    if not path.is_relative_to(root) or path.suffix.lower() != ".py" or not path.is_file():
        return {"error": f"技能里没有找到脚本 {rel}"}

    raw_args = args if isinstance(args, list) else []
    if len(raw_args) > MAX_SCRIPT_ARGS:
        return {"error": f"参数太多，最多 {MAX_SCRIPT_ARGS} 个"}
    clean_args = [str(item) for item in raw_args]
    if any(len(item) > MAX_ARG_CHARS or "\x00" in item for item in clean_args):
        return {"error": "参数过长或包含非法字符"}
    if input_text is not None and len(str(input_text)) > MAX_INPUT_CHARS:
        return {"error": f"input_text 超过 {MAX_INPUT_CHARS} 字"}

    can_output_image = rel in image_output_scripts(skill)
    uses_output = any(OUTPUT_FILE_PLACEHOLDER in item for item in clean_args)
    if uses_output and not can_output_image:
        return {"error": f"脚本 {rel} 未声明允许输出图片，不能使用 {OUTPUT_FILE_PLACEHOLDER}"}
    if uses_output and output_path is None:
        return {"error": f"参数里用了 {OUTPUT_FILE_PLACEHOLDER}，但未分配输出文件路径"}

    resolved_images = image_paths or {}
    resolved_indices: set[int] = set()
    if resolved_images:
        for idx, item in enumerate(clean_args):
            if item in resolved_images:
                clean_args[idx] = str(resolved_images[item])
                resolved_indices.add(idx)

    output_used = False
    output_indices: set[int] = set()
    if can_output_image:
        for item in clean_args:
            if _is_ambiguous_out_prefix(item):
                return {"error": f"不允许使用输出参数缩写 {item}，请使用 --out {OUTPUT_FILE_PLACEHOLDER}"}
        if output_path is not None:
            # 完整处理所有 --out / -o / --out=... / -o... / {output_file} 出现位置，防止重复传参或拼接绕过重定向
            idx = 0
            while idx < len(clean_args):
                item = clean_args[idx]
                if item == OUTPUT_FILE_PLACEHOLDER:
                    clean_args[idx] = str(output_path)
                    output_used = True
                    output_indices.add(idx)
                elif _is_output_flag(item):
                    if idx + 1 >= len(clean_args):
                        return {"error": f"参数 {item} 缺少输出路径"}
                    clean_args[idx + 1] = str(output_path)
                    output_used = True
                    output_indices.add(idx + 1)
                    idx += 1
                elif item.startswith("--out="):
                    clean_args[idx] = f"--out={output_path}"
                    output_used = True
                    output_indices.add(idx)
                elif item.startswith("-o") and len(item) > 2:
                    clean_args[idx] = f"-o{output_path}"
                    output_used = True
                    output_indices.add(idx)
                elif OUTPUT_FILE_PLACEHOLDER in item:
                    clean_args[idx] = item.replace(OUTPUT_FILE_PLACEHOLDER, str(output_path))
                    output_used = True
                    output_indices.add(idx)
                idx += 1
            if output_used:
                output_path.parent.mkdir(parents=True, exist_ok=True)

        # 校验所有图片输入参数：仅允许已鉴权解析的 image_paths 或技能目录内的文件，禁止跨用户任意本地路径读取
        in_variadic_image_flag = False
        idx = 0
        while idx < len(clean_args):
            item = clean_args[idx]
            if idx in resolved_indices or idx in output_indices:
                idx += 1
                continue
            if item.startswith("-"):
                in_variadic_image_flag = (item == "--views")
                if "=" in item:
                    flag_name, flag_val = item.split("=", 1)
                    if _is_image_input_flag(flag_name):
                        if flag_val in resolved_images:
                            clean_args[idx] = f"{flag_name}={resolved_images[flag_val]}"
                            resolved_indices.add(idx)
                        elif flag_val and not _is_allowed_skill_local_file(flag_val, root):
                            return {"error": f"图片输入参数 {flag_name} 只能使用对话里的图片 ID，不能直接传入本地文件路径"}
                elif _is_image_input_flag(item) and item != "--views":
                    if idx + 1 < len(clean_args) and (idx + 1) not in resolved_indices:
                        val = clean_args[idx + 1]
                        if val and not _is_allowed_skill_local_file(val, root):
                            return {"error": f"图片输入参数 {item} 只能使用对话里的图片 ID，不能直接传入本地文件路径"}
                    idx += 1
                idx += 1
                continue
            if in_variadic_image_flag:
                if item and not _is_allowed_skill_local_file(item, root):
                    return {"error": "图片输入参数 --views 只能使用对话里的图片 ID，不能直接传入本地文件路径"}
            elif _looks_like_external_path(item, root):
                return {"error": "图片输出脚本不允许直接传入本地文件路径，请使用对话里的图片 ID"}
            idx += 1

    with tempfile.TemporaryDirectory(prefix="skill-script-") as tmp:
        if input_text is not None:
            input_path = Path(tmp) / "input.txt"
            input_path.write_text(str(input_text), encoding="utf-8")
            clean_args = [str(input_path) if item == INPUT_FILE_PLACEHOLDER else item for item in clean_args]
        elif INPUT_FILE_PLACEHOLDER in clean_args:
            return {"error": f"参数里用了 {INPUT_FILE_PLACEHOLDER}，但没有提供 input_text"}
        # 参数逐个传入、不经过 shell；-E 忽略环境变量里的 Python 配置，-s 不加载用户目录的包，-B 不往技能目录写缓存。
        # -E 也会忽略 PYTHONIOENCODING / PYTHONUTF8，所以用 -X utf8 强制 UTF-8：Windows 默认按 GBK 输出，中文和路径会乱码
        env = {key: os.environ[key] for key in ("PATH", "SYSTEMROOT", "TEMP", "TMP") if key in os.environ}
        if can_output_image:
            env["DESIGNFLOW_ALLOWED_INPUTS"] = json.dumps(
                [str(p.resolve()) for p in resolved_images.values()], ensure_ascii=False,
            )
            env["DESIGNFLOW_ALLOWED_SKILL_ROOT"] = str(root)
            if output_used and output_path is not None:
                env["DESIGNFLOW_ALLOWED_OUTPUT"] = str(output_path.resolve())
        try:
            proc = subprocess.run(
                [sys.executable, "-E", "-X", "utf8", "-s", "-B", str(path), *clean_args],
                cwd=str(root), env=env, capture_output=True, timeout=SCRIPT_TIMEOUT_SECONDS,
                stdin=subprocess.DEVNULL,
            )
        except subprocess.TimeoutExpired:
            return {"error": f"脚本运行超过 {SCRIPT_TIMEOUT_SECONDS} 秒，已停止；请缩小查询条件"}
        except OSError as exc:
            return {"error": f"脚本无法运行：{exc}"}

    output = proc.stdout.decode("utf-8", errors="replace")
    if proc.returncode != 0:
        output += "\n" + proc.stderr.decode("utf-8", errors="replace")
    extra_roots = [skill.source_path]
    if output_used and output_path is not None:
        extra_roots.append(output_path.parent)
    output = _relativize(output.strip(), root, extra_roots)
    truncated = len(output) > SKILL_CONTEXT_MAX_CHARS
    if truncated:
        output = output[:SKILL_CONTEXT_MAX_CHARS].rstrip() + "\n\n[输出过长已截断，请加上更多筛选条件再查]"
    result = {"exit_code": proc.returncode, "output": output, "truncated": truncated}
    if output_used and output_path is not None and proc.returncode == 0 and output_path.is_file():
        result["output_file"] = str(output_path)
    return result
