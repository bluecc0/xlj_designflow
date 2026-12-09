"""
AI image adapters.

Flow:
1. Optionally upload reference images to the provider.
2. Submit an async image generation task.
3. Poll task status until completed.
4. Download the final image into output/ai-images/{user_id}/{YYYY-MM-DD}/.
"""
from __future__ import annotations

import asyncio
import base64
import io
import json
import logging
import re
import random
import threading
import time
import uuid
from datetime import date
from pathlib import Path
from typing import Any, Callable
from urllib.parse import quote

import httpx
from PIL import Image, ImageOps

from .config import settings
from .seedream import SEEDREAM_ALIASES, SEEDREAM_MODEL
from .task_checkpoint import checkpoint, atomic_write, CheckpointError, UpstreamTaskFailed

logger = logging.getLogger(__name__)

_sub2api_slots = asyncio.Semaphore(max(1, int(settings.cliproxy_max_concurrency)))
_tuzi_slots = asyncio.Semaphore(max(1, int(settings.tuzi_max_concurrency)))
_wokey_slots = asyncio.Semaphore(max(1, int(settings.wokey_max_concurrency)))


class TransientTaskStatusError(RuntimeError):
    pass


class FinalImageDownloadError(RuntimeError):
    stage = "download"

    def __init__(self, message: str, *, task_id: str = "") -> None:
        super().__init__(message)
        self.task_id = task_id


class AmbiguousUpstreamError(RuntimeError):
    """同步请求响应不完整，是否受理由 on_accepted 信号另行判断。"""
    stage = "ambiguous"

    def __init__(self, message: str, *, task_id: str = "", provider: str = "") -> None:
        super().__init__(message)
        self.task_id = task_id
        self.provider = provider


class SafetyReviewError(RuntimeError):
    """上游明确因内容安全审核拒绝任务。"""


class AllProvidersFailedError(RuntimeError):
    """所有候选线路均已完成两轮尝试但没有成功结果。"""


_TRANSIENT_TASK_STATUS_CODES = {408, 409, 425, 429, 500, 502, 503, 504, 520, 522, 523, 524}

_HTTP_ERRORS: dict[int, str] = {
    400: "请求格式错误，可能是参数不合法",
    401: "API Key 验证失败，请检查配置",
    402: "账户余额不足或需要充值，请检查 APIMart 账户",
    403: "账号无权限或余额不足",
    404: "接口路径不存在或模型不可用",
    413: "上传的参考图过大",
    429: "请求过于频繁，请稍后重试",
    500: "服务商内部错误，请稍后重试",
    503: "服务暂时不可用，请稍后重试",
}

SUPPORTED_MODELS: dict[str, str] = {
    "nano-banana-pro": "gemini-3-pro-image-preview",
    "nano-banana-2.1": "gemini-nano-banana-2.1",
    "nano-banana-3": "nano-banana-3",
    "nano-banana-3-ext": "nano-banana-3",
    "gemini-nano-banana-3": "nano-banana-3",
    "gemini-nano-banana-3-preview": "nano-banana-3",
    "google/nano-banana-3": "nano-banana-3",
    "google/gemini-nano-banana-3": "nano-banana-3",
    **SEEDREAM_ALIASES,
    "gpt-image-2": "gpt-image-2",
    "gpt-image-2.5": "gpt-image-2.5",
    "gpt-image-2.5-flare": "gpt-image-2.5-flare",
    "gpt-image-2.5-sunburst": "gpt-image-2.5-sunburst",
    "gpt-image-2.6": "gpt-image-2.6",
    "gpt-image-2.6-flare": "gpt-image-2.6-flare",
    "gpt-image-2.6-sunburst": "gpt-image-2.6-sunburst",
}
SLASH_MODEL_MAP = SUPPORTED_MODELS

PROVIDER_APIMART = "apimart"
PROVIDER_APIMART_EXT = "apimart-ext"
PROVIDER_APIMART_26_EXT = "apimart-26-ext"
PROVIDER_APIMART_NB3_EXT = "apimart-nb3-ext"
APIMART_ASYNC_PROVIDERS = {PROVIDER_APIMART, PROVIDER_APIMART_EXT, PROVIDER_APIMART_26_EXT, PROVIDER_APIMART_NB3_EXT}
PROVIDER_ADOBE2API = "adobe2api"
PROVIDER_TUZI = "tuzi"
PROVIDER_KIE = "kie"
PROVIDER_WOKEY = "wokey"
# 按上游任务号恢复的线路：重启后只查询原任务，不重复提交。
TASK_RESUMABLE_PROVIDERS = APIMART_ASYNC_PROVIDERS | {PROVIDER_KIE}

_OUTPUT_DIR = settings.output_path / "ai-images"
_OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

_SIZE_MAP: dict[str, tuple[str, str]] = {
    "auto": ("auto", "1K"),
    "1024x1024": ("1:1", "1K"),
    "2048x2048": ("1:1", "2K"),
    "4096x4096": ("1:1", "4K"),
    "768x1024": ("3:4", "1K"),
    "1536x2048": ("3:4", "2K"),
    "2448x3264": ("3:4", "4K"),
    "1280x1024": ("5:4", "1K"),
    "2560x2048": ("5:4", "2K"),
    "1080x1920": ("9:16", "1K"),
    "1152x2048": ("9:16", "2K"),
    "2160x3840": ("9:16", "4K"),
}

_CN_DIGIT_MAP = {"一": "1", "二": "2", "三": "3", "四": "4", "五": "5", "六": "6", "七": "7", "八": "8", "九": "9"}


def normalize_reference_prompt(prompt: str) -> str:
    """将 Prompt 中对参考图的显式指代标准化为 [image N]。

    仅接受明确引用，避免把「构图1 / 效果图1」这类普通词误改写：
    - @图片1 / @图2 / @1 / #3 / ＃1
    - 第 1 张图 / 第一张图
    """
    if not prompt:
        return prompt

    pattern = (
        r'[@＃#](?:图片|图)?([1-9])|'
        r'(?:第\s*([1-9]|[一-九])\s*张图)'
    )

    def _repl(m: re.Match[str]) -> str:
        raw = m.group(1) or m.group(2)
        num = _CN_DIGIT_MAP.get(raw, raw)
        return f"[image {num}]"

    return re.sub(pattern, _repl, prompt)


def _api_error_msg(status: int, raw: str) -> str:
    hint = _HTTP_ERRORS.get(status, "")
    base = f"HTTP {status}"
    if hint:
        base += f" - {hint}"
    detail = raw
    if raw:
        try:
            import json as _json
            body = _json.loads(raw)
            err = body.get("error") if isinstance(body, dict) else None
            if isinstance(err, dict):
                code = str(err.get("code") or "").strip()
                msg = str(err.get("message") or "").strip()
                if code and msg:
                    detail = msg if code.lower() in msg.lower() else f"{code}: {msg}"
                else:
                    detail = msg or code or raw
            elif isinstance(err, str):
                detail = err
        except Exception:
            pass
        base += f" ({detail[:200]})"
    return base


def format_generation_error(
    exc: BaseException | str | None,
    *,
    stage: str = "",
    provider: str = "",
    model: str = "",
    job_id: str = "",
    task_id: str = "",
) -> str:
    """把异常整理成可排查的用户可见错误文案，保证非空。"""
    if isinstance(exc, BaseException):
        raw = (str(exc) or "").strip() or type(exc).__name__
        exc_name = type(exc).__name__
    else:
        raw = (str(exc) if exc is not None else "").strip()
        exc_name = ""
    if not raw:
        raw = "未返回具体错误信息"

    # 常见可操作提示（附加在原文后，不替换上游细节）
    low = raw.lower()
    tip = ""
    if isinstance(exc, AmbiguousUpstreamError) or any(k in low for k in (
        "请求可能已送达", "状态不确定", "不切换渠道",
    )):
        tip = "请求状态暂时无法确认，请先在任务中心或服务商后台核对，避免立即重复提交"
    elif any(k in low for k in ("timeout", "timed out", "超时")):
        tip = "可稍后重试，或换线路"
    elif any(k in low for k in ("401", "api key", "unauthorized", "鉴权", "验证失败")):
        tip = "请检查 API Key / 线路配置"
    elif any(k in low for k in ("402", "403", "余额", "insufficient", "quota", "payment")):
        tip = "请检查账户余额或权限"
    elif any(k in low for k in ("429", "rate limit", "too many", "频繁")):
        tip = "请求过频，请稍后再试"
    elif any(k in low for k in ("502", "503", "504", "upstream", "disconnected", "connection", "network", "dns")):
        tip = "上游服务或网络异常，可换线路重试"
    elif any(k in low for k in ("content", "safety", "policy", "违规", "审核", "moderation", "blocked")):
        tip = "可能触发内容安全策略，请调整提示词或参考图"
    elif any(k in low for k in ("413", "too large", "过大")):
        tip = "参考图可能过大，请压缩后重试"

    # 避免重复堆叠元信息：若原文已含 job= 则不再附加
    meta_parts: list[str] = []
    if stage and f"阶段={stage}" not in raw and f"stage={stage}" not in low:
        meta_parts.append(f"阶段={stage}")
    if provider and f"线路={provider}" not in raw and provider not in raw:
        meta_parts.append(f"线路={provider}")
    if model and f"模型={model}" not in raw and model not in raw:
        meta_parts.append(f"模型={model}")
    if job_id and f"job={job_id[:8]}" not in raw and job_id not in raw:
        meta_parts.append(f"job={job_id[:8]}")
    if task_id and f"task={task_id}" not in raw and task_id not in raw:
        meta_parts.append(f"task={task_id}")
    if exc_name and exc_name not in raw and not raw.startswith(exc_name):
        # 仅在原文太短/无类型信息时附加异常类名
        if len(raw) < 24 or raw in {"Error", "Exception", "RuntimeError"}:
            meta_parts.insert(0, exc_name)

    msg = raw
    if meta_parts:
        msg = f"{raw}（{' · '.join(meta_parts)}）"
    if tip and tip not in msg:
        msg = f"{msg}。{tip}"
    return msg[:800]


def _safe_user_id(user_id: str) -> str:
    safe = "".join(ch for ch in str(user_id or "").strip() if ch.isalnum() or ch in ("-", "_"))
    return safe or "anonymous"


def _ensure_user_output_dir(user_id: str) -> Path:
    """用户根目录：output/ai-images/{user_id}/（refs/thumbs 等仍挂在这里）"""
    out_dir = _OUTPUT_DIR / _safe_user_id(user_id)
    out_dir.mkdir(parents=True, exist_ok=True)
    return out_dir


def _ensure_user_dated_output_dir(user_id: str, day: date | None = None) -> Path:
    """按日期拆分的成图目录：output/ai-images/{user_id}/{YYYY-MM-DD}/"""
    day_key = (day or date.today()).isoformat()  # YYYY-MM-DD
    out_dir = _ensure_user_output_dir(user_id) / day_key
    out_dir.mkdir(parents=True, exist_ok=True)
    return out_dir


def _ai_image_public_url(path: Path) -> str:
    """磁盘路径 → 对外 URL /ai-images/...（支持任意嵌套子目录）"""
    resolved = path.resolve()
    root = _OUTPUT_DIR.resolve()
    try:
        rel = resolved.relative_to(root)
    except ValueError:
        # 兜底：不应发生；至少返回文件名以免写库失败
        return f"/ai-images/{path.name}"
    return f"/ai-images/{rel.as_posix()}"


def generate_inspiration_thumb(image_url: str, user_id: str, job_id: str, max_width: int = 480) -> tuple[str, int, int]:
    """从 image_url 加载原图，生成 ≤max_width 宽度的 webp 缩略图，返回 (URL 路径, 缩略图宽, 缩略图高)。
    失败时回退返回 (原 URL, 0, 0)。"""
    from PIL import Image
    from urllib.parse import unquote
    # 从 image_url (/ai-images/xxx) 推断磁盘路径
    if not image_url.startswith("/ai-images/"):
        return image_url, 0, 0
    rel = unquote(image_url[len("/ai-images/"):])
    src_path = _OUTPUT_DIR / rel
    if not src_path.exists():
        return image_url, 0, 0
    thumb_dir = _OUTPUT_DIR / user_id / "thumbs"
    thumb_dir.mkdir(parents=True, exist_ok=True)
    thumb_path = thumb_dir / f"{job_id}.webp"
    if thumb_path.exists():
        # 缓存命中：重新读尺寸返回
        try:
            with Image.open(thumb_path) as im:
                return f"/ai-images/{user_id}/thumbs/{job_id}.webp", im.width, im.height
        except Exception:
            pass
    try:
        with Image.open(src_path) as im:
            # 动图（如 GIF）直接用原图预览，静态 webp 只会留下第一帧
            if getattr(im, "is_animated", False):
                return image_url, im.width, im.height
            im = im.convert("RGB")
            ratio = max_width / im.width if im.width > max_width else 1
            new_size = (int(im.width * ratio), int(im.height * ratio))
            im = im.resize(new_size, Image.LANCZOS)
            im.save(thumb_path, "WEBP", quality=82, method=4)
        return f"/ai-images/{user_id}/thumbs/{job_id}.webp", new_size[0], new_size[1]
    except Exception:
        return image_url, 0, 0


def get_inspiration_thumb_url_if_exists(image_url: str, user_id: str, job_id: str) -> str:
    """只返回已经存在的缩略图 URL；不存在时回退原图，不做同步生成。"""
    if not image_url.startswith("/ai-images/"):
        return image_url
    thumb_path = _OUTPUT_DIR / user_id / "thumbs" / f"{job_id}.webp"
    if thumb_path.exists():
        return f"/ai-images/{user_id}/thumbs/{job_id}.webp"
    return image_url


def save_user_refs(user_id: str, job_id: str, refs: list[tuple[bytes, str]]) -> list[str]:
    """持久化任务使用的参考图到磁盘，返回相对路径列表。"""
    ref_dir = _ensure_user_output_dir(user_id) / "refs" / job_id
    ref_dir.mkdir(parents=True, exist_ok=True)
    paths: list[str] = []
    for i, (ref_bytes, ref_name) in enumerate(refs):
        ext = Path(ref_name).suffix.lower() if ref_name.lower().endswith((".png", ".jpg", ".jpeg", ".webp")) else ".png"
        safe_name = f"ref_{i:02d}{ext}"
        ref_path = ref_dir / safe_name
        atomic_write(ref_path, ref_bytes)
        paths.append(str(ref_path))
    return paths


def load_user_refs(user_id: str, job_id: str) -> list[tuple[bytes, str]]:
    """从磁盘加载任务使用的参考图，严格保持索引顺序。"""
    ref_dir = _ensure_user_output_dir(user_id) / "refs" / job_id
    if not ref_dir.exists():
        return []
    refs: list[tuple[bytes, str]] = []
    for p in sorted(ref_dir.iterdir(), key=lambda path: path.name):
        if p.is_file() and re.fullmatch(r"ref_\d+\.(png|jpg|jpeg|webp)", p.name, re.IGNORECASE):
            refs.append((p.read_bytes(), p.name))
    return refs


def touch_user_refs(user_id: str, job_id: str) -> None:
    """更新参考图目录的修改时间，延长保留期限。"""
    try:
        ref_dir = _ensure_user_output_dir(user_id) / "refs" / job_id
        if ref_dir.exists():
            ref_dir.touch()
            for p in ref_dir.iterdir():
                if p.is_file():
                    p.touch()
    except Exception:
        pass


def cleanup_user_refs(user_id: str, job_id: str) -> None:
    """删除用户参考图临时目录。"""
    import shutil
    ref_dir = _ensure_user_output_dir(user_id) / "refs" / job_id
    if ref_dir.exists():
        shutil.rmtree(ref_dir, ignore_errors=True)


def cleanup_expired_user_refs(max_age_days: int = 7) -> int:
    """清理超过保留期限（默认 7 天）的参考图目录，返回清理的目录数量。"""
    import shutil
    cutoff = time.time() - (max(1, int(max_age_days)) * 86400)
    cleaned = 0
    try:
        if not _OUTPUT_DIR.exists():
            return 0
        for user_dir in _OUTPUT_DIR.iterdir():
            if not user_dir.is_dir():
                continue
            refs_root = user_dir / "refs"
            if not refs_root.is_dir():
                continue
            for job_ref_dir in list(refs_root.iterdir()):
                if not job_ref_dir.is_dir():
                    continue
                try:
                    stat = job_ref_dir.stat()
                    if stat.st_mtime < cutoff:
                        shutil.rmtree(job_ref_dir, ignore_errors=True)
                        cleaned += 1
                except Exception:
                    pass
    except Exception as e:
        logger.warning("cleanup_expired_user_refs encountered error: %s", e)
    return cleaned


def _model_credentials(model: str) -> tuple[str, str]:
    base_url = settings.ai_image_base_url.rstrip("/")
    api_key = settings.ai_image_api_key
    if model == "gemini-3-pro-image-preview" and settings.nano_banana_api_key:
        api_key = settings.nano_banana_api_key
        base_url = (settings.nano_banana_base_url or settings.ai_image_base_url).rstrip("/")
    if not api_key:
        raise ValueError("AI_IMAGE_API_KEY 未配置，请在 .env 中填写")
    if base_url.endswith("/v1"):
        base_url = base_url[:-3]
    return base_url, api_key


def _ai_image_client_kwargs(timeout: float | httpx.Timeout) -> dict[str, Any]:
    kwargs: dict[str, Any] = {"timeout": timeout, "trust_env": False}
    proxy_url = (getattr(settings, "ai_image_api_proxy_url", "") or "").strip()
    if proxy_url:
        kwargs["proxy"] = proxy_url
    return kwargs


PROVIDER_AUTO = "auto"


def normalize_provider(provider: str | None = None) -> str:
    clean = (provider or settings.ai_image_provider or PROVIDER_AUTO).strip().casefold()
    if clean in ("auto", "smart", "智能路由", "智能"):
        return PROVIDER_AUTO
    if clean in ("apimart", "api-mart", "api_mart"):
        return PROVIDER_APIMART
    if clean in ("sub2api", "sub2-api", "sub_2api"):
        return PROVIDER_SUB2API
    if clean in ("adobe2api", "adobe-2api", "adobe"):
        return PROVIDER_ADOBE2API
    if clean in ("tuzi", "tu-zi", "兔子", "兔子api"):
        return PROVIDER_TUZI
    if clean in ("wokey", "wokey.ai", "wokey-ai"):
        return PROVIDER_WOKEY
    raise ValueError(f"未知生图线路: {provider}")


def normalize_model_name(model: str) -> str:
    clean = (model or "").strip()
    if not clean:
        raise ValueError("model 不能为空")
    return SUPPORTED_MODELS.get(clean.casefold(), clean)


_normalize_model_name = normalize_model_name


_APIMART_GPT_IMAGE_25_MODELS = {"gpt-image-2.5-flare", "gpt-image-2.5-sunburst"}
_GPT_IMAGE_26_VARIANT_MODELS = {"gpt-image-2.6-flare", "gpt-image-2.6-sunburst"}
_APIMART_NANO_BANANA_21_MODEL = "gemini-nano-banana-2.1"
_APIMART_NANO_BANANA_3_MODEL = "gemini-nano-banana-3"
_APIMART_NANO_BANANA_3_EXT_MODEL = "nano-banana-3-ext"
_NANO_BANANA_21_EXTRA_RATIOS = {"4:5", "1:4", "4:1", "1:8", "8:1", "21:9"}
_NANO_BANANA_3_RATIOS = {
    "auto", "1:1", "1:4", "1:8", "2:3", "3:2", "3:4", "4:1", "4:3", "4:5", "5:4", "8:1", "9:16", "16:9", "21:9",
}
_NANO_BANANA_3_RESOLUTIONS = {"1K", "2K", "4K", "8K"}
_SEEDREAM_5_MODELS = {SEEDREAM_MODEL}
_SEEDREAM_5_RATIOS = {"auto", "1:1", "4:3", "3:4", "16:9", "9:16", "3:2", "2:3", "2:1", "1:2", "21:9"}
_SEEDREAM_5_RESOLUTIONS = {"1K", "1.5K", "2K"}


def _normalize_seedream_size(size: str, resolution: str) -> tuple[str, str]:
    """Seedream 使用独立尺寸契约，避免 1.5K 和宽幅比例被通用映射覆盖。"""
    clean = (size or "auto").strip()
    res = (resolution or "2K").strip().upper()
    if clean.upper() in _SEEDREAM_5_RESOLUTIONS:
        return clean.upper(), ""
    pixels = re.fullmatch(r"(\d+)[xX×](\d+)", clean)
    if pixels and f"{pixels[1]}:{pixels[2]}" not in _SEEDREAM_5_RATIOS:
        width, height = int(pixels[1]), int(pixels[2])
        if height <= 0 or not (921600 <= width * height <= 4624220 and 1 / 16 <= width / height <= 16):
            raise ValueError("Seedream 5.5 图片尺寸超出允许范围")
        # 精确像素优先于 resolution，上游不再使用该档位。
        return f"{width}x{height}", ""
    clean = clean.replace("x", ":")
    if clean not in _SEEDREAM_5_RATIOS:
        raise ValueError("Seedream 5.5 不支持该比例")
    if res not in _SEEDREAM_5_RESOLUTIONS:
        raise ValueError("Seedream 5.5 仅支持 1K、1.5K、2K 分辨率")
    return clean, res


def _apimart_model_name(model: str, variant: str = "") -> str:
    """将逻辑模型和类型映射为 APIMart 文档要求的实际模型名。"""
    model_name = _normalize_model_name(model)
    if model_name in NANO_BANANA_3_MODELS:
        return _APIMART_NANO_BANANA_3_MODEL
    if model_name == "gpt-image-2.6":
        requested_variant = (variant or "").strip().lower()
        return f"gpt-image-2.6-{requested_variant if requested_variant in {'flare', 'sunburst'} else 'flare'}"
    if model_name != "gpt-image-2.5":
        return model_name
    requested_variant = (variant or "").strip().lower()
    if requested_variant in {"flare", "sunburst"}:
        return f"gpt-image-2.5-{requested_variant}"
    configured = (getattr(settings, "ai_image_gpt_25_model", "") or "gpt-image-2.5-flare").strip().lower()
    if configured not in _APIMART_GPT_IMAGE_25_MODELS:
        logger.warning("未知的 AI_IMAGE_GPT_25_MODEL=%s，回退到 gpt-image-2.5-flare", configured)
        return "gpt-image-2.5-flare"
    return configured


def _normalize_nano_banana_3_size(size: str, resolution: str = "") -> tuple[str, str]:
    """APIMart Gemini Nano Banana 3 仅接受宽高比或 auto（禁止像素尺寸）及 1K/2K/4K/8K。"""
    clean = (size or "auto").strip()
    clean_lower = clean.replace("×", "x").replace("X", "x").lower()
    explicit_res = (resolution or "").strip().upper()
    if explicit_res and explicit_res not in _NANO_BANANA_3_RESOLUTIONS:
        raise ValueError(f"Nano Banana 3 不支持该分辨率: {resolution}")

    if clean_lower in _WOKEY_NANO_BANANA_3_PIXEL_META:
        ratio, inferred_tier = _WOKEY_NANO_BANANA_3_PIXEL_META[clean_lower]
        return ratio, explicit_res or inferred_tier

    if clean in _SIZE_MAP:
        mapped_ratio, mapped_res = _SIZE_MAP[clean]
        return mapped_ratio, explicit_res or mapped_res

    ratio_candidate = "auto" if clean_lower == "auto" else clean_lower.replace("x", ":")
    if ratio_candidate in _NANO_BANANA_3_RATIOS:
        return ratio_candidate, explicit_res or "1K"

    return "1:1", explicit_res or "1K"


def _normalize_size(size: str, resolution: str = "") -> tuple[str, str]:
    clean = (size or "").strip()
    explicit_resolution = (resolution or "").strip().upper()
    if explicit_resolution not in ("1K", "2K", "4K"):
        explicit_resolution = ""

    if clean in _SIZE_MAP:
        mapped_ratio, mapped_resolution = _SIZE_MAP[clean]
        # 像素尺寸命中时 ratio 以 map 为准；显式 resolution 覆盖 map 中的默认清晰度
        # （例如 size=auto + resolution=2K 不能被 _SIZE_MAP["auto"] 的 1K 盖掉）
        return mapped_ratio, explicit_resolution or mapped_resolution

    clean_resolution = explicit_resolution or "1K"
    if clean in ("auto", "1:1", "3:4", "4:3", "5:4", "4:5", "9:16", "16:9", "2:3", "3:2"):
        return clean, clean_resolution
    return "1:1", clean_resolution


def _extract_error_text(resp: httpx.Response) -> str:
    try:
        data = resp.json()
    except Exception:
        return resp.text[:160]
    if isinstance(data, dict):
        error = data.get("error")
        if isinstance(error, dict):
            code = str(error.get("code") or "").strip()
            msg = str(error.get("message") or error.get("detail") or "").strip()
            if code and msg:
                detail = msg if code.lower() in msg.lower() else f"{code}: {msg}"
            else:
                detail = msg or code or str(data)
            return detail[:160]
        return str(data.get("message") or data.get("detail") or data)[:160]
    return str(data)[:160]


def _extract_upload_url(payload: Any) -> str | None:
    if isinstance(payload, str):
        clean = payload.strip()
        if clean.startswith("{") or clean.startswith("["):
            try:
                return _extract_upload_url(json.loads(clean))
            except Exception:
                pass
        if clean.startswith("http://") or clean.startswith("https://") or clean.startswith("/"):
            return clean
    if isinstance(payload, dict):
        for key in ("url", "image_url", "file_url"):
            value = payload.get(key)
            if isinstance(value, str) and value.strip():
                return value.strip()
        for key in ("data", "result", "output"):
            url = _extract_upload_url(payload.get(key))
            if url:
                return url
    if isinstance(payload, list):
        for item in payload:
            url = _extract_upload_url(item)
            if url:
                return url
    return None


def _extract_result_url(payload: Any) -> str | None:
    if isinstance(payload, str):
        clean = payload.strip()
        if clean.startswith("{") or clean.startswith("["):
            try:
                return _extract_result_url(json.loads(clean))
            except Exception:
                pass
        if clean and (clean.startswith("http://") or clean.startswith("https://") or clean.startswith("/")):
            return clean
    if isinstance(payload, dict):
        for key in ("url", "image_url", "imageUrl", "download_url"):
            value = payload.get(key)
            if isinstance(value, str) and value.strip():
                return value.strip()
            if isinstance(value, list):
                nested = _extract_result_url(value)
                if nested:
                    return nested
        for key in ("images", "results", "data", "output", "result"):
            url = _extract_result_url(payload.get(key))
            if url:
                return url
    if isinstance(payload, list):
        for item in payload:
            url = _extract_result_url(item)
            if url:
                return url
    return None


def _extract_b64_or_image_url(payload: Any) -> str | None:
    if isinstance(payload, str):
        clean = payload.strip()
        if clean.startswith("{") or clean.startswith("["):
            try:
                found = _extract_b64_or_image_url(json.loads(clean))
                if found:
                    return found
            except Exception:
                pass
        if clean.startswith("data:image/"):
            return clean
        if clean.startswith("http://") or clean.startswith("https://") or clean.startswith("/"):
            return clean

        # 部分 OpenAI-compatible 生图服务会在 content 中返回说明文字或 Markdown，
        # 例如「图片已生成：![result](https://.../image.png)」。
        data_match = re.search(
            r"data:image/[a-zA-Z0-9.+-]+;base64,[a-zA-Z0-9+/=_-]+",
            clean,
        )
        if data_match:
            return data_match.group(0)
        markdown_match = re.search(
            r"!\[[^\]]*\]\(\s*<?((?:https?://|/)[^>\s)]+)>?(?:\s+['\"][^'\"]*['\"])?\s*\)",
            clean,
            re.IGNORECASE,
        )
        if markdown_match:
            return markdown_match.group(1)
        html_match = re.search(
            r"<img\b[^>]*\bsrc\s*=\s*['\"]((?:https?://|/)[^'\"]+)['\"]",
            clean,
            re.IGNORECASE,
        )
        if html_match:
            return html_match.group(1)
        url_match = re.search(r"https?://[^\s<>\"'\])}]+", clean, re.IGNORECASE)
        if url_match:
            return url_match.group(0).rstrip(".,;")
        return None
    if isinstance(payload, dict):
        # OpenAI chat.completions 风格：choices[].message.content 可能是 data URL / 外链 / 多模态 list
        choices = payload.get("choices")
        if isinstance(choices, list):
            for choice in choices:
                if not isinstance(choice, dict):
                    continue
                message = choice.get("message") or {}
                content = message.get("content") if isinstance(message, dict) else None
                if isinstance(content, str):
                    found = _extract_b64_or_image_url(content)
                    if found:
                        return found
                elif isinstance(content, list):
                    for part in content:
                        if not isinstance(part, dict):
                            continue
                        if part.get("type") == "image_url":
                            image_url = part.get("image_url")
                            if isinstance(image_url, dict):
                                found = _extract_b64_or_image_url(image_url.get("url"))
                            else:
                                found = _extract_b64_or_image_url(image_url)
                            if found:
                                return found
                        found = _extract_b64_or_image_url(part.get("text") or part.get("url"))
                        if found:
                            return found
                elif isinstance(content, dict):
                    found = _extract_b64_or_image_url(content)
                    if found:
                        return found
        data = payload.get("data")
        if isinstance(data, list):
            for item in data:
                if isinstance(item, dict):
                    b64_json = item.get("b64_json")
                    if isinstance(b64_json, str) and b64_json.strip():
                        output_format = str(payload.get("output_format") or "png").strip().lower()
                        mime_type = {
                            "jpeg": "image/jpeg",
                            "jpg": "image/jpeg",
                            "webp": "image/webp",
                            "gif": "image/gif",
                        }.get(output_format, "image/png")
                        return f"data:{mime_type};base64,{b64_json.strip()}"
                    url = _extract_result_url(item.get("url") or item.get("image_url"))
                    if url:
                        return url
        return _extract_result_url(payload)
    if isinstance(payload, list):
        for item in payload:
            found = _extract_b64_or_image_url(item)
            if found:
                return found
    return _extract_result_url(payload)


def _extension_from_mime(mime_type: str) -> str:
    clean = (mime_type or "").split(";")[0].strip().lower()
    if clean == "image/jpeg":
        return ".jpg"
    if clean == "image/webp":
        return ".webp"
    if clean == "image/gif":
        return ".gif"
    return ".png"


def _result_image_suffix(content: bytes, fallback: str = ".png") -> str:
    """按文件头判断结果图真实格式，上游声明的格式不可靠（如 GIF 也可能标成 png）。"""
    head = bytes(content[:12])
    if head.startswith((b"GIF87a", b"GIF89a")):
        return ".gif"
    if head.startswith(b"\x89PNG"):
        return ".png"
    if head.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return ".webp"
    return fallback


def _mime_from_filename(filename: str) -> str:
    suffix = Path(filename or "").suffix.lower()
    if suffix in (".jpg", ".jpeg"):
        return "image/jpeg"
    if suffix == ".webp":
        return "image/webp"
    if suffix == ".gif":
        return "image/gif"
    return "image/png"


def _image_bytes_to_data_url(image_bytes: bytes, filename: str) -> str:
    if not image_bytes:
        raise RuntimeError(f"参考图为空: {filename or 'unknown'}")
    mime_type = _mime_from_filename(filename)
    encoded = base64.b64encode(image_bytes).decode("ascii")
    return f"data:{mime_type};base64,{encoded}"


def _save_data_url_image(data_url: str, *, user_id: str, prefix: str = "ai_image") -> str:
    match = re.match(r"^data:(image/[a-zA-Z0-9.+-]+);base64,(.+)$", data_url or "", re.DOTALL)
    if not match:
        raise RuntimeError("返回了无法识别的图片 data URL")
    mime_type, raw_b64 = match.groups()
    try:
        content = base64.b64decode(raw_b64, validate=True)
    except Exception as exc:
        raise RuntimeError("图片 base64 解码失败") from exc
    if not content:
        raise RuntimeError("图片内容为空")
    out_dir = _ensure_user_dated_output_dir(user_id)
    filename = f"{prefix}_{uuid.uuid4().hex}{_result_image_suffix(content, _extension_from_mime(mime_type))}"
    out_path = out_dir / filename
    atomic_write(out_path, content)
    local_url = _ai_image_public_url(out_path)
    checkpoint("downloaded", local_url=local_url)
    return local_url


def _extract_vertex_image_data_url(payload: Any) -> str | None:
    if isinstance(payload, dict):
        inline_data = payload.get("inlineData") or payload.get("inline_data")
        if isinstance(inline_data, dict):
            raw_b64 = inline_data.get("data")
            if isinstance(raw_b64, str) and raw_b64.strip():
                mime_type = str(inline_data.get("mimeType") or inline_data.get("mime_type") or "image/png").strip()
                return f"data:{mime_type};base64,{raw_b64.strip()}"
        for key in ("candidates", "content", "parts", "data", "result", "output"):
            data_url = _extract_vertex_image_data_url(payload.get(key))
            if data_url:
                return data_url
    if isinstance(payload, list):
        for item in payload:
            data_url = _extract_vertex_image_data_url(item)
            if data_url:
                return data_url
    return None


def _extract_vertex_usage(payload: Any) -> dict[str, int] | None:
    if not isinstance(payload, dict):
        return None
    usage = payload.get("usageMetadata")
    if not isinstance(usage, dict):
        return None
    input_tokens = int(usage.get("promptTokenCount") or 0)
    output_tokens = int(usage.get("candidatesTokenCount") or 0)
    total_tokens = int(usage.get("totalTokenCount") or (input_tokens + output_tokens))
    return {
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "total_tokens": total_tokens,
    }


def _extract_task_id(payload: Any) -> str | None:
    if isinstance(payload, str) and payload:
        return payload
    if isinstance(payload, dict):
        for key in ("task_id", "id"):
            value = payload.get(key)
            if isinstance(value, str) and value:
                return value
        for key in ("data", "result", "output"):
            task_id = _extract_task_id(payload.get(key))
            if task_id:
                return task_id
    if isinstance(payload, list):
        for item in payload:
            task_id = _extract_task_id(item)
            if task_id:
                return task_id
    return None


def _extract_status(payload: Any) -> str | None:
    if isinstance(payload, dict):
        for key in ("status", "state"):
            value = payload.get(key)
            if isinstance(value, str) and value:
                return value
        for key in ("data", "result", "output"):
            status = _extract_status(payload.get(key))
            if status:
                return status
    if isinstance(payload, list):
        for item in payload:
            status = _extract_status(item)
            if status:
                return status
    return None


def _extract_progress(payload: Any) -> int | None:
    """提取生图进度（0-100），文档：data.progress"""
    if isinstance(payload, dict):
        value = payload.get("progress")
        if isinstance(value, (int, float)):
            return max(0, min(100, int(value)))
    return None


def _extract_task_cost(payload: Any) -> float | None:
    """从任务状态响应中提取费用（APIMart data.cost）"""
    from .cost_pricing import valid_cost
    if isinstance(payload, dict):
        cost = valid_cost(payload.get("cost"))
        if cost is not None:
            return cost
        data = payload.get("data")
        if isinstance(data, dict):
            return valid_cost(data.get("cost"))
    return None


def _extract_task_detail(payload: Any) -> dict:
    """从任务状态响应中提取任务详情（status, cost, estimated_time, actual_time）"""
    detail: dict = {}
    if isinstance(payload, dict):
        data = payload.get("data") if isinstance(payload.get("data"), dict) else payload
        if isinstance(data, dict):
            for key in ("status", "progress", "cost", "estimated_time", "actual_time"):
                val = data.get(key)
                if key == "cost":
                    from .cost_pricing import valid_cost
                    val = valid_cost(val)
                if val is not None:
                    detail[key] = val
    return detail


def _extract_task_error(payload: Any) -> str | None:
    """从 API 响应中提取错误详情，优先返回完整结构化信息（code + message + type）"""
    if isinstance(payload, dict):
        # APIMart 格式: {"data": {"error": {"code": "...", "message": "...", "type": "..."}}}
        for key in ("error", "message", "detail"):
            value = payload.get(key)
            if isinstance(value, str) and value:
                return value
            if isinstance(value, dict):
                code = value.get("code", "")
                msg = value.get("message", "")
                etype = value.get("type", "")
                parts = [p for p in [code, msg, etype] if p]
                if parts:
                    return " | ".join(parts)
                nested = _extract_task_error(value)
                if nested:
                    return nested
        for key in ("data", "result", "output"):
            nested = _extract_task_error(payload.get(key))
            if nested:
                return nested
    if isinstance(payload, list):
        for item in payload:
            nested = _extract_task_error(item)
            if nested:
                return nested
    return None


_APIMART_REFERENCE_MAX_EDGE = 4096


def _reference_image_type(image_bytes: bytes, filename: str) -> str:
    try:
        with Image.open(io.BytesIO(image_bytes)) as image:
            return Image.MIME.get(image.format or "", "application/octet-stream")
    except Exception:
        suffix = Path(filename).suffix.lower()
        return {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".webp": "image/webp",
        }.get(suffix, "application/octet-stream")


def _normalize_apimart_reference(
    image_bytes: bytes,
    *,
    max_edge: int = _APIMART_REFERENCE_MAX_EDGE,
) -> tuple[bytes, str, str]:
    """Convert provider-incompatible reference images to a bounded RGB JPEG."""
    with Image.open(io.BytesIO(image_bytes)) as source:
        image = ImageOps.exif_transpose(source)
        if image.mode in {"RGBA", "LA"} or "transparency" in image.info:
            rgba = image.convert("RGBA")
            background = Image.new("RGB", rgba.size, "white")
            background.paste(rgba, mask=rgba.getchannel("A"))
            image = background
        else:
            image = image.convert("RGB")
        image.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
        output = io.BytesIO()
        image.save(output, format="JPEG", quality=92, optimize=True)
    return output.getvalue(), "reference.jpg", "image/jpeg"


async def _upload_reference_image(
    client: httpx.AsyncClient,
    base_url: str,
    headers: dict[str, str],
    image_bytes: bytes,
    filename: str,
) -> str:
    endpoint = f"{base_url}/v1/uploads/images"
    content_type = _reference_image_type(image_bytes, filename)
    normalized = False
    try:
        with Image.open(io.BytesIO(image_bytes)) as image:
            if max(image.size) > _APIMART_REFERENCE_MAX_EDGE:
                image_bytes, filename, content_type = _normalize_apimart_reference(image_bytes)
                normalized = True
    except Exception:
        pass

    upload_name = f"reference_{uuid.uuid4().hex}{_extension_from_mime(content_type)}"
    files = {"file": (upload_name, image_bytes, content_type)}
    resp = await client.post(endpoint, headers={"Authorization": headers["Authorization"]}, files=files)
    if (
        not normalized
        and resp.status_code == 400
        and "invalid image content" in _extract_error_text(resp).lower()
    ):
        try:
            image_bytes, filename, content_type = _normalize_apimart_reference(image_bytes)
        except Exception:
            pass
        else:
            files = {"file": (filename, image_bytes, content_type)}
            resp = await client.post(
                endpoint,
                headers={"Authorization": headers["Authorization"]},
                files=files,
            )
    if not resp.is_success:
        raise RuntimeError(f"上传参考图失败：{_api_error_msg(resp.status_code, _extract_error_text(resp))}")
    url = _extract_upload_url(resp.json())
    if not url:
        raise RuntimeError(f"上传参考图成功，但响应中没有可用 URL: {resp.text[:160]}")
    # Keep existing escapes and signed query delimiters intact.
    return quote(url, safe=":/?#[]@!$&'()*+,;=%")


async def _submit_generation_task(
    client: httpx.AsyncClient,
    *,
    base_url: str,
    headers: dict[str, str],
    model: str,
    prompt: str,
    size: str,
    resolution: str = "",
    variant: str = "flare",
    quality: str = "",
    reference_urls: list[str] | None = None,
    apimart_ext: bool = False,
    output_format: str = "",
) -> str:
    model_name = _apimart_model_name(model, variant)
    is_seedream_5 = model_name in _SEEDREAM_5_MODELS
    is_nano_banana_3 = model_name == _APIMART_NANO_BANANA_3_MODEL
    is_gpt_26_ext = apimart_ext and model_name in _GPT_IMAGE_26_VARIANT_MODELS
    if is_seedream_5:
        ratio, resolution = _normalize_seedream_size(size, resolution)
    elif is_nano_banana_3:
        ratio, resolution = _normalize_nano_banana_3_size(size, resolution)
    else:
        ratio, resolution = _normalize_size(size, resolution)
    is_nano_banana_21 = model_name in {_APIMART_NANO_BANANA_21_MODEL, f"{_APIMART_NANO_BANANA_21_MODEL}-ext"}
    if is_nano_banana_21 and size.strip() in _NANO_BANANA_21_EXTRA_RATIOS:
        ratio = size.strip()
    if is_gpt_26_ext and size.strip() == "21:9":
        ratio = "21:9"
    # APIMart 文档要求 GPT Image 2/2.5 的 resolution 使用小写。
    if model_name == "gpt-image-2" or model_name in _APIMART_GPT_IMAGE_25_MODELS or model_name in _GPT_IMAGE_26_VARIANT_MODELS:
        resolution = resolution.lower()
    final_prompt = normalize_reference_prompt(prompt) if reference_urls else prompt
    if is_seedream_5:
        if apimart_ext:
            raise ValueError("Seedream 5.5 仅支持 APIMart 普通线路")
        if len(reference_urls or []) > 10:
            raise ValueError("Seedream 5.5 最多支持 10 张参考图")
        payload: dict[str, Any] = {
            "model": model_name,
            "prompt": final_prompt,
            "size": ratio if ratio != "auto" else resolution,
            "n": 1,
            "output_format": "png",
        }
        # 档位直接用 size；只有宽高比写法传 resolution，精确像素不能附带它。
        if ratio in _SEEDREAM_5_RATIOS and ratio != "auto":
            payload["resolution"] = resolution
    elif is_nano_banana_3:
        if len(reference_urls or []) > 14:
            raise ValueError("Nano Banana 3 最多支持 14 张参考图")
        if apimart_ext:
            # APIMart nano-banana-3-ext 规范：使用 aspect_ratio + resolution，提交时省略 n / quality / async。
            payload = {
                "model": _APIMART_NANO_BANANA_3_EXT_MODEL,
                "prompt": final_prompt,
                "aspect_ratio": ratio,
                "resolution": resolution.upper(),
            }
        else:
            payload = {
                "model": _APIMART_NANO_BANANA_3_MODEL,
                "prompt": final_prompt,
                "size": ratio,
                "resolution": resolution.upper(),
                "n": 1,
            }
    elif is_nano_banana_21:
        payload = {
            "model": f"{_APIMART_NANO_BANANA_21_MODEL}-ext" if apimart_ext else model_name,
            "prompt": final_prompt,
            "size": ratio,
            "resolution": resolution.upper(),
            # 并发由本地拆分任务实现，Ext 每个上游任务只允许一张成品图。
            "n": 1,
        }
        if payload["model"].endswith("-ext"):
            # 由本地路由处理回退，保留真实线路、任务号和计费诊断。
            payload["official_fallback"] = False
    elif apimart_ext:
        ext_version = model_name.rsplit("-", 1)[-1] if is_gpt_26_ext else (variant or "flare").strip().lower()
        if ext_version not in {"flare", "sunburst"}:
            ext_version = "flare"
        payload = {
            "model": "gpt-image-2.6-ext" if is_gpt_26_ext else "gpt-image-2.5-ext",
            "version": ext_version,
            "prompt": final_prompt,
            "size": ratio,
            "resolution": resolution.lower() if is_gpt_26_ext else resolution.upper(),
            "n": 1,
        }
    else:
        payload = {
            "model": model_name,
            "prompt": final_prompt,
            "size": ratio,
            "resolution": resolution,
        }
    if not apimart_ext and model_name == "gpt-image-2":
        payload["official_fallback"] = True
    elif is_gpt_26_ext or (not apimart_ext and (model_name in _APIMART_GPT_IMAGE_25_MODELS or model_name in _GPT_IMAGE_26_VARIANT_MODELS)):
        clean_quality = (quality or getattr(settings, "ai_image_gpt_25_quality", "auto") or "auto").strip().lower()
        if clean_quality not in {"auto", "low", "medium", "high", "xhigh", "max"}:
            clean_quality = "auto"
        payload["quality"] = clean_quality
    if is_gpt_26_ext and len(reference_urls or []) > 16:
        raise ValueError("GPT Image 2.6 Ext 最多支持 16 张参考图")
    if output_format == "gif":
        if model_name not in _GPT_IMAGE_26_VARIANT_MODELS or reference_urls:
            raise ValueError("GIF 动图仅支持 GPT Image 2.6 文生图")
        # GIF 仅文生图且不能传比例；Ext 保留 resolution，普通版省略尺寸字段。
        payload.pop("size", None)
        if not is_gpt_26_ext:
            payload.pop("resolution", None)
        payload["output_format"] = "gif"
    if reference_urls:
        payload["image_urls"] = reference_urls
    endpoint = f"{base_url}/v1/images/generations"
    request_headers = dict(headers)
    if apimart_ext and not is_nano_banana_21 and not is_gpt_26_ext and not is_nano_banana_3:
        request_headers["X-APIMart-Response-Version"] = "2026-07-27"
        request_headers["Idempotency-Key"] = str(uuid.uuid4())
    checkpoint("submitting")
    resp = await client.post(endpoint, json=payload, headers=request_headers)
    if not resp.is_success:
        # 保留 HTTP 状态供调度层判断；408 / 5xx 不能证明上游未受理。
        raise RuntimeError(
            f"提交生图任务失败：{_api_error_msg(resp.status_code, _extract_error_text(resp))}"
        )
    try:
        data = resp.json()
    except Exception as exc:
        raise AmbiguousUpstreamError(
            f"APIMart POST 成功但返回不是 JSON，上游状态无法确认：{resp.text[:300]}",
            provider=PROVIDER_APIMART,
        ) from exc
    task_id = _extract_task_id(data)
    if not task_id:
        raise AmbiguousUpstreamError(
            f"APIMart POST 成功但未返回 task_id，上游状态无法确认：{str(data)[:200]}",
            provider=PROVIDER_APIMART,
        )
    return str(task_id)


async def _fetch_task_status(
    client: httpx.AsyncClient,
    *,
    base_url: str,
    headers: dict[str, str],
    task_id: str,
) -> dict[str, Any]:
    """查询任务状态。使用官方文档规范的端点 GET /v1/tasks/{task_id}"""
    endpoint = f"{base_url}/v1/tasks/{task_id}"
    try:
        resp = await client.get(endpoint, headers=headers, params={"language": "zh"})
    except httpx.RequestError as exc:
        raise TransientTaskStatusError(f"查询任务状态网络异常：{exc}") from exc
    if resp.is_success:
        # 文档格式: {"code": 200, "data": {"id": ..., "status": "...", "progress": 50, ...}}
        body = resp.json()
        if isinstance(body, dict):
            if "data" in body and isinstance(body["data"], dict):
                return body["data"]
            return body
        raise RuntimeError(f"任务状态响应格式异常: {str(body)[:200]}")
    last_error = _api_error_msg(resp.status_code, _extract_error_text(resp))
    if resp.status_code in _TRANSIENT_TASK_STATUS_CODES:
        raise TransientTaskStatusError(f"查询任务状态临时失败：{last_error}")
    raise RuntimeError(f"查询任务状态失败：{last_error}")


async def _wait_for_task_result(
    client: httpx.AsyncClient,
    *,
    base_url: str,
    headers: dict[str, str],
    task_id: str,
    timeout_seconds: int = 1000,
    poll_interval: float = 2.0,
    on_progress: Callable[[int, str], Any] | None = None,
) -> tuple[str, int, dict | None]:
    """轮询等待任务完成，返回 (图片URL, 进度百分比, 任务详情{status,cost,estimated_time,actual_time})。"""
    deadline = time.monotonic() + timeout_seconds
    last_status = "queued"
    last_progress = 0
    completed_without_url = 0
    transient_status_errors = 0
    max_transient_status_errors = 12
    while time.monotonic() < deadline:
        try:
            data = await _fetch_task_status(client, base_url=base_url, headers=headers, task_id=task_id)
            transient_status_errors = 0  # 成功获取后重置计数
        except TransientTaskStatusError as exc:
            transient_status_errors += 1
            logger.warning(
                "task status transient error: task_id=%s attempt=%s error=%s",
                task_id,
                transient_status_errors,
                exc,
            )
            if transient_status_errors >= max_transient_status_errors:
                raise RuntimeError(f"查询任务状态连续失败次数过多: {exc}") from exc
            backoff = min(max(poll_interval, 2.0) * (1.4 ** min(transient_status_errors, 4)), 8.0)
            await asyncio_sleep(backoff + random.uniform(0, 0.35))
            continue
        status = str(_extract_status(data) or "").lower()
        last_status = status or last_status
        last_progress = _extract_progress(data) or last_progress
        if on_progress:
            try:
                on_progress(last_progress, status)
            except Exception:
                pass
        if status in {"completed", "succeeded", "success", "done"}:
            url = _extract_result_url(data)
            if url:
                detail = _extract_task_detail(data)
                return url, 100, detail if detail else None
            completed_without_url += 1
            logger.warning(
                "task completed but no image url yet: task_id=%s attempt=%s payload=%s",
                task_id,
                completed_without_url,
                str(data)[:500],
            )
            if completed_without_url >= 10:
                raise RuntimeError(
                    f"任务已完成，但未拿到图片 URL（task_id={task_id}）: {str(data)[:500]}"
                )
            await asyncio_sleep(1.5)
            continue
        if status in {"failed", "error", "cancelled", "canceled"}:
            extracted = _extract_task_error(data)
            if extracted:
                error_text = str(extracted)[:400]
            else:
                # 上游只回 status=failed 无 error 字段时，至少带上原始 payload 片段
                error_text = f"上游状态={status}，详情={str(data)[:360]}"
            raise UpstreamTaskFailed(f"生图任务失败（task_id={task_id}）: {error_text}")
        await asyncio_sleep(poll_interval)
    raise RuntimeError(
        f"生图任务超时（task_id={task_id}），最后状态={last_status or 'unknown'}，进度={last_progress}%"
    )


async def asyncio_sleep(seconds: float) -> None:
    import asyncio

    await asyncio.sleep(seconds)


async def _download_final_image(
    client: httpx.AsyncClient,
    *,
    image_url: str,
    user_id: str,
    task_id: str = "",
) -> str:
    checkpoint("downloading", result_url=image_url)
    proxy_url = settings.ai_image_download_proxy_url
    download_client = client
    owned_client: httpx.AsyncClient | None = None
    if proxy_url:
        owned_client = httpx.AsyncClient(
            timeout=httpx.Timeout(180.0, connect=20.0),
            trust_env=False,
            proxy=proxy_url,
            follow_redirects=True,
        )
        download_client = owned_client

    resp: httpx.Response | None = None
    last_error: BaseException | None = None
    try:
        for attempt in range(1, 4):
            try:
                resp = await download_client.get(image_url)
                if resp.is_success:
                    break
                if resp.status_code not in _TRANSIENT_TASK_STATUS_CODES or attempt == 3:
                    raise FinalImageDownloadError(
                        f"下载结果图片失败：HTTP {resp.status_code}",
                        task_id=task_id,
                    )
                last_error = RuntimeError(f"HTTP {resp.status_code}")
            except FinalImageDownloadError:
                raise
            except httpx.RequestError as exc:
                last_error = exc
                if attempt == 3:
                    raise FinalImageDownloadError(
                        f"下载结果图片网络失败：{type(exc).__name__}: {exc}",
                        task_id=task_id,
                    ) from exc
            await asyncio_sleep(float(attempt))
    finally:
        if owned_client is not None:
            await owned_client.aclose()

    if resp is None or not resp.is_success:
        raise FinalImageDownloadError(
            f"下载结果图片失败：{last_error or '未知错误'}",
            task_id=task_id,
        )
    filename = f"{uuid.uuid4().hex}{_result_image_suffix(resp.content)}"
    out_dir = _ensure_user_dated_output_dir(user_id)
    out_path = out_dir / filename
    atomic_write(out_path, resp.content)
    local_url = _ai_image_public_url(out_path)
    checkpoint("downloaded", local_url=local_url)
    return local_url


async def generate_image(
    model: str,
    prompt: str,
    size: str = "1024x1024",
    resolution: str = "",
    user_id: str = "anonymous",
    variant: str = "flare",
    quality: str = "",
    apimart_ext: bool = False,
) -> dict:
    model_name = _normalize_model_name(model)
    base_url, api_key = _model_credentials(model_name)
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(**_ai_image_client_kwargs(180)) as client:
        task_id = await _submit_generation_task(
            client,
            base_url=base_url,
            headers=headers,
            model=model_name,
            prompt=prompt,
            size=size,
            resolution=resolution,
            variant=variant,
            quality=quality,
            apimart_ext=apimart_ext,
        )
        result_url, _, _task_detail = await _wait_for_task_result(
            client,
            base_url=base_url,
            headers=headers,
            task_id=task_id,
        )
        local_url = await _download_final_image(
            client, image_url=result_url, user_id=user_id, task_id=task_id
        )
    return {
        "url": local_url,
        "model": model_name,
        "prompt": prompt,
        "size": size,
        "resolution": resolution,
        "task_id": task_id,
        "cost": _task_detail.get("cost") if _task_detail else None,
        "estimated_time": _task_detail.get("estimated_time") if _task_detail else None,
        "actual_time": _task_detail.get("actual_time") if _task_detail else None,
    }


async def generate_image_with_reference(
    model: str,
    prompt: str,
    images: list[tuple[bytes, str]],
    size: str = "1024x1024",
    resolution: str = "",
    user_id: str = "anonymous",
    variant: str = "flare",
    quality: str = "",
    apimart_ext: bool = False,
) -> dict:
    model_name = _normalize_model_name(model)
    base_url, api_key = _model_credentials(model_name)
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(**_ai_image_client_kwargs(240)) as client:
        reference_urls: list[str] = []
        for index, (image_bytes, filename) in enumerate(images[:9]):
            safe_name = filename or f"reference_{index}.png"
            reference_urls.append(
                await _upload_reference_image(client, base_url, headers, image_bytes, safe_name)
            )
        task_id = await _submit_generation_task(
            client,
            base_url=base_url,
            headers=headers,
            model=model_name,
            prompt=prompt,
            size=size,
            resolution=resolution,
            reference_urls=reference_urls,
            variant=variant,
            quality=quality,
            apimart_ext=apimart_ext,
        )
        result_url, _, _task_detail = await _wait_for_task_result(
            client,
            base_url=base_url,
            headers=headers,
            task_id=task_id,
        )
        local_url = await _download_final_image(
            client, image_url=result_url, user_id=user_id, task_id=task_id
        )
    return {
        "url": local_url,
        "model": model_name,
        "prompt": prompt,
        "size": size,
        "resolution": resolution,
        "reference": True,
        "task_id": task_id,
        "cost": _task_detail.get("cost") if _task_detail else None,
        "estimated_time": _task_detail.get("estimated_time") if _task_detail else None,
        "actual_time": _task_detail.get("actual_time") if _task_detail else None,
    }


async def generate_image_async(
    model: str,
    prompt: str,
    size: str = "1024x1024",
    resolution: str = "",
    user_id: str = "anonymous",
    variant: str = "flare",
    quality: str = "",
    on_progress: Callable[[int, str], Any] | None = None,
    on_accepted: Callable[[str], Any] | None = None,
    apimart_ext: bool = False,
    output_format: str = "",
) -> dict:
    """异步生图：提交任务 → 轮询进度 → 下载结果。

    on_progress(progress, api_status) 用于 UI/持久化。
    on_accepted(task_id) 仅在上游明确接受任务后触发（用于智能路由防重复计费）。
    """
    model_name = _normalize_model_name(model)
    base_url, api_key = _model_credentials(model_name)
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(**_ai_image_client_kwargs(180)) as client:
        task_id = await _submit_generation_task(
            client,
            base_url=base_url,
            headers=headers,
            model=model_name,
            prompt=prompt,
            size=size,
            resolution=resolution,
            variant=variant,
            quality=quality,
            apimart_ext=apimart_ext,
            output_format=output_format,
        )
        if on_accepted:
            on_accepted(str(task_id))
        if on_progress:
            on_progress(10, "submitted")
        result_url, _, _task_detail = await _wait_for_task_result(
            client,
            base_url=base_url,
            headers=headers,
            task_id=task_id,
            on_progress=on_progress,
        )
        local_url = await _download_final_image(
            client, image_url=result_url, user_id=user_id, task_id=task_id
        )
    return {
        "url": local_url,
        "model": model_name,
        "prompt": prompt,
        "size": size,
        "resolution": resolution,
        "task_id": task_id,
        "cost": _task_detail.get("cost") if _task_detail else None,
        "estimated_time": _task_detail.get("estimated_time") if _task_detail else None,
        "actual_time": _task_detail.get("actual_time") if _task_detail else None,
    }


async def generate_image_with_reference_async(
    model: str,
    prompt: str,
    images: list[tuple[bytes, str]],
    size: str = "1024x1024",
    resolution: str = "",
    user_id: str = "anonymous",
    variant: str = "flare",
    quality: str = "",
    on_progress: Callable[[int], Any] | None = None,
    on_accepted: Callable[[str], Any] | None = None,
    apimart_ext: bool = False,
) -> dict:
    """异步图生图：上传参考图 → 提交任务 → 轮询进度 → 下载结果。"""
    model_name = _normalize_model_name(model)
    base_url, api_key = _model_credentials(model_name)
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    async with httpx.AsyncClient(**_ai_image_client_kwargs(240)) as client:
        reference_urls: list[str] = []
        for index, (image_bytes, filename) in enumerate(images[:9]):
            safe_name = filename or f"reference_{index}.png"
            reference_urls.append(
                await _upload_reference_image(client, base_url, headers, image_bytes, safe_name)
            )
        task_id = await _submit_generation_task(
            client,
            base_url=base_url,
            headers=headers,
            model=model_name,
            prompt=prompt,
            size=size,
            resolution=resolution,
            reference_urls=reference_urls,
            variant=variant,
            quality=quality,
            apimart_ext=apimart_ext,
        )
        if on_accepted:
            on_accepted(str(task_id))
        if on_progress:
            try:
                on_progress(10, "submitted")  # type: ignore[misc]
            except TypeError:
                on_progress(10)
        result_url, _, _task_detail = await _wait_for_task_result(
            client,
            base_url=base_url,
            headers=headers,
            task_id=task_id,
            on_progress=on_progress,
        )
        local_url = await _download_final_image(
            client, image_url=result_url, user_id=user_id, task_id=task_id
        )
    return {
        "url": local_url,
        "model": model_name,
        "prompt": prompt,
        "size": size,
        "resolution": resolution,
        "reference": True,
        "task_id": task_id,
        "cost": _task_detail.get("cost") if _task_detail else None,
        "estimated_time": _task_detail.get("estimated_time") if _task_detail else None,
        "actual_time": _task_detail.get("actual_time") if _task_detail else None,
    }


async def resume_image_async(*, provider: str, model: str, user_id: str,
                             recovery: dict, on_progress=None) -> dict:
    """Recover an accepted task or its result. This function never sends a POST."""
    task_id = str(recovery.get("task_id") or "")
    result_url = str(recovery.get("result_url") or "")
    detail = {}
    if provider in APIMART_ASYNC_PROVIDERS:
        base_url, api_key = _model_credentials(_normalize_model_name(model))
        async with httpx.AsyncClient(**_ai_image_client_kwargs(240)) as client:
            if not result_url:
                if not task_id:
                    raise RuntimeError("原生图任务缺少上游任务号")
                result_url, _, detail = await _wait_for_task_result(
                    client, base_url=base_url,
                    headers={"Authorization": f"Bearer {api_key}"},
                    task_id=task_id, on_progress=on_progress,
                )
            local_url = await _download_final_image(
                client, image_url=result_url, user_id=user_id, task_id=task_id,
            )
    elif provider == PROVIDER_KIE:
        base_url, _, api_key = _kie_credentials()
        async with httpx.AsyncClient(**_ai_image_client_kwargs(240)) as client:
            if not result_url:
                if not task_id:
                    raise RuntimeError("原生图任务缺少上游任务号")
                result_url, detail = await _wait_for_kie_task(
                    client, base_url=base_url, api_key=api_key, task_id=task_id, on_progress=on_progress,
                )
            local_url = await _download_final_image(
                client, image_url=result_url, user_id=user_id, task_id=task_id,
            )
    elif result_url and provider == PROVIDER_SUB2API:
        local_url = await _download_cliproxy_image(
            result_url, user_id=user_id, api_key=settings.cliproxy_api_key,
        )
    elif result_url and provider == PROVIDER_TUZI:
        local_url = await _download_tuzi_image(
            result_url, user_id=user_id, api_key=settings.tuzi_api_key,
        )
    elif result_url and provider == PROVIDER_WOKEY:
        local_url = await _download_wokey_image(
            result_url, user_id=user_id, api_key=settings.wokey_api_key,
        )
    elif result_url and provider == PROVIDER_ADOBE2API:
        async with httpx.AsyncClient(**_ai_image_client_kwargs(180)) as client:
            local_url = await _download_final_image(
                client, image_url=result_url, user_id=user_id, task_id=task_id,
            )
    else:
        raise RuntimeError("该渠道未提供原任务查询接口")
    return {"url": local_url, "provider": provider, "task_id": task_id,
            **(detail or {})}


# ── Sub2API/CLIProxyAPI 订阅线路 ───────────────────────────────────────────────

PROVIDER_SUB2API = "sub2api"

_CLIPROXY_SIZE_MAP: dict[str, dict[str, str]] = {
    "1K": {
        "auto": "1024x1024",
        "1:1": "1024x1024",
        "4:5": "1024x1280",
        "5:4": "1280x1024",
        "3:4": "1152x1536",
        "4:3": "1536x1152",
        "2:3": "1024x1536",
        "3:2": "1536x1024",
        "9:16": "864x1536",
        "16:9": "1536x864",
        "9:21": "672x1568",
        "21:9": "1568x672",
    },
    "2K": {
        "auto": "2048x2048",
        "1:1": "2048x2048",
        "4:5": "1600x2000",
        "5:4": "2000x1600",
        "3:4": "1536x2048",
        "4:3": "2048x1536",
        "2:3": "1344x2016",
        "3:2": "2016x1344",
        "9:16": "1152x2048",
        "16:9": "2048x1152",
        "9:21": "1152x2688",
        "21:9": "2688x1152",
    },
    "4K": {
        "auto": "2880x2880",
        "1:1": "2880x2880",
        "4:5": "2560x3200",
        "5:4": "3200x2560",
        "3:4": "2448x3264",
        "4:3": "3264x2448",
        "2:3": "2336x3504",
        "3:2": "3504x2336",
        "9:16": "2160x3840",
        "16:9": "3840x2160",
        "9:21": "1632x3808",
        "21:9": "3808x1632",
    },
}

_CLIPROXY_PIXEL_ALIAS: dict[str, str] = {
    # 历史 UI/旧服务商像素值兼容到文档推荐尺寸。
    "1024x1024": "1024x1024",
    "2048x2048": "2048x2048",
    "4096x4096": "2880x2880",
    "1024x1280": "1024x1280",
    "1280x1024": "1280x1024",
    "1152x1536": "1152x1536",
    "1536x1152": "1536x1152",
    "1024x1536": "1024x1536",
    "1536x1024": "1536x1024",
    "864x1536": "864x1536",
    "1536x864": "1536x864",
    "768x1024": "1152x1536",
    "1024x768": "1536x1152",
    "1080x1920": "864x1536",
    "1920x1080": "1536x864",
    "1360x2048": "1344x2016",
    "2048x1360": "2016x1344",
    "2480x3312": "2448x3264",
    "3312x2480": "3264x2448",
    "3520x2336": "3504x2336",
    "2336x3520": "2336x3504",
}


def _cliproxy_size(size: str, resolution: str = "") -> str:
    raw_size = str(size or "auto").strip().lower().replace("×", "x")
    raw_resolution = str(resolution or "1K").strip().upper()
    if raw_resolution not in _CLIPROXY_SIZE_MAP:
        raw_resolution = "1K"
    if raw_size in _CLIPROXY_SIZE_MAP[raw_resolution]:
        return _CLIPROXY_SIZE_MAP[raw_resolution][raw_size]
    if raw_size in _CLIPROXY_PIXEL_ALIAS:
        return _CLIPROXY_PIXEL_ALIAS[raw_size]
    if re.match(r"^\d{2,5}x\d{2,5}$", raw_size):
        return raw_size
    return _CLIPROXY_SIZE_MAP[raw_resolution]["auto"]


def _with_aspect_hint(prompt: str, mapped_size: str) -> str:
    """订阅线路的上游只把 size 当参考，画幅主要跟着 prompt 的构图走（例如"从左向右奔跑"会出横图）。
    在 prompt 末尾写明比例和横竖，让成图比例和请求一致。"""
    m = re.match(r"^(\d+)x(\d+)$", mapped_size or "")
    if not m:
        return prompt
    w, h = int(m.group(1)), int(m.group(2))
    if w == h:
        orientation = "正方形构图"
    else:
        orientation = "竖版构图，高大于宽" if h > w else "横版构图，宽大于高"
    ratio = next((r for r, px in _CLIPROXY_SIZE_MAP["1K"].items() if r != "auto"
                  and abs(int(px.split("x")[0]) / int(px.split("x")[1]) - w / h) < 0.02), f"{w}:{h}")
    return f"{prompt}\n画面比例 {ratio}，{orientation}，主体完整位于画面内。"


def _cliproxy_headers(api_key: str, *, json_request: bool = False) -> dict[str, str]:
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36",
        "Accept-Language": "en,zh;q=0.9,zh-CN;q=0.8",
    }
    if json_request:
        headers["Content-Type"] = "application/json"
    return headers


def _save_base64_image(b64_value: str, *, user_id: str) -> str:
    raw = str(b64_value or "")
    if "," in raw and raw.startswith("data:"):
        raw = raw.split(",", 1)[1]
    try:
        image_bytes = base64.b64decode(raw)
    except Exception as exc:
        raise RuntimeError(f"CLIProxyAPI 图片 base64 解码失败: {exc}") from exc
    if not image_bytes:
        raise RuntimeError("CLIProxyAPI 返回的 base64 图片为空")
    filename = f"{uuid.uuid4().hex}{_result_image_suffix(image_bytes)}"
    out_dir = _ensure_user_dated_output_dir(user_id)
    out_path = out_dir / filename
    atomic_write(out_path, image_bytes)
    local_url = _ai_image_public_url(out_path)
    checkpoint("downloaded", local_url=local_url)
    return local_url


async def _download_cliproxy_image(
    image_url: str,
    *,
    user_id: str,
    api_key: str,
) -> str:
    checkpoint("downloading", result_url=image_url)
    timeout = httpx.Timeout(300.0, connect=30.0)
    client_kwargs: dict[str, Any] = {"timeout": timeout, "trust_env": False}
    if settings.cliproxy_proxy_url:
        client_kwargs["proxy"] = settings.cliproxy_proxy_url
    async with httpx.AsyncClient(**client_kwargs) as client:
        resp = await client.get(image_url)
        if resp.status_code in (401, 403):
            resp = await client.get(image_url, headers=_cliproxy_headers(api_key))
        if not resp.is_success:
            raise RuntimeError(f"下载 CLIProxyAPI 结果图片失败：HTTP {resp.status_code}")
        filename = f"{uuid.uuid4().hex}{_result_image_suffix(resp.content)}"
        out_dir = _ensure_user_dated_output_dir(user_id)
        out_path = out_dir / filename
        atomic_write(out_path, resp.content)
        local_url = _ai_image_public_url(out_path)
        checkpoint("downloaded", local_url=local_url)
        return local_url


async def _save_cliproxy_response_image(data: dict[str, Any], *, user_id: str, api_key: str) -> tuple[str, dict[str, Any]]:
    if not isinstance(data, dict):
        raise RuntimeError(f"CLIProxyAPI 响应格式异常: {str(data)[:200]}")
    if data.get("error"):
        raise RuntimeError(f"CLIProxyAPI 生图失败: {str(data.get('error'))[:300]}")
    items = data.get("data")
    if not isinstance(items, list) or not items:
        raise RuntimeError(f"CLIProxyAPI 响应中没有图片 data: {str(data)[:300]}")
    item = items[0]
    if not isinstance(item, dict):
        raise RuntimeError(f"CLIProxyAPI 图片条目格式异常: {str(item)[:200]}")
    if item.get("b64_json"):
        return _save_base64_image(str(item.get("b64_json")), user_id=user_id), item
    if item.get("url"):
        return await _download_cliproxy_image(str(item.get("url")), user_id=user_id, api_key=api_key), item
    raise RuntimeError(f"CLIProxyAPI 图片条目没有 b64_json 或 url: {str(item)[:300]}")


_SUB2API_GPT_IMAGE_25_MODELS = {"gpt-image-2.5-flare", "gpt-image-2.5-sunburst"}
# GPT Image 2.6：Sub2API 支持 1K；APIMart 普通和 Ext 支持全部档位。
GPT_IMAGE_26_MODELS = {"gpt-image-2.6", "gpt-image-2.6-flare", "gpt-image-2.6-sunburst"}
_SUB2API_GPT_IMAGE_26_MODELS = _GPT_IMAGE_26_VARIANT_MODELS
_SUB2API_ALLOWED_MODELS = {"gpt-image-2", *_SUB2API_GPT_IMAGE_25_MODELS, *_SUB2API_GPT_IMAGE_26_MODELS}


def _sub2api_model_name(model: str, variant: str = "") -> str:
    """将逻辑模型和变体映射为 Sub2API/CLIProxyAPI 实际模型名。"""
    model_name = _normalize_model_name(model)
    if model_name in _SUB2API_GPT_IMAGE_25_MODELS or model_name in _SUB2API_GPT_IMAGE_26_MODELS:
        return model_name
    if model_name == "gpt-image-2.6":
        requested_variant = (variant or "").strip().lower()
        return f"gpt-image-2.6-{requested_variant if requested_variant in {'flare', 'sunburst'} else 'flare'}"
    if model_name == "gpt-image-2.5":
        requested_variant = (variant or "").strip().lower()
        if requested_variant in {"flare", "sunburst"}:
            return f"gpt-image-2.5-{requested_variant}"
        configured = (getattr(settings, "ai_image_gpt_25_model", "") or "gpt-image-2.5-flare").strip().lower()
        if configured in _SUB2API_GPT_IMAGE_25_MODELS:
            return configured
        return "gpt-image-2.5-flare"
    if model_name == "gpt-image-2":
        return "gpt-image-2"
    return model_name


async def generate_sub2api_async(
    model: str,
    prompt: str,
    images: list[tuple[bytes, str]] | None = None,
    size: str = "1024x1024",
    resolution: str = "",
    user_id: str = "anonymous",
    variant: str = "flare",
    quality: str = "",
    on_progress: Callable[[int, str], Any] | None = None,
    on_accepted: Callable[[str], Any] | None = None,
) -> dict:
    """订阅线路：通过 CLIProxyAPI 的 OpenAI Images 兼容接口生图。"""
    base_url = settings.cliproxy_base_url.rstrip("/")
    api_key = settings.cliproxy_api_key
    if not base_url or not api_key:
        raise RuntimeError("CLIProxyAPI 未配置：请检查 CLIPROXY_BASE_URL/CLIPROXY_API_KEY")
    if base_url.endswith("/v1"):
        api_base = base_url
    else:
        api_base = f"{base_url}/v1"

    model_name = _sub2api_model_name(model, variant)
    if model_name not in _SUB2API_ALLOWED_MODELS:
        raise RuntimeError(f"CLIProxyAPI 订阅线路当前不支持模型 {model}")

    refs = (images or [])[:9]
    mapped_size = _cliproxy_size(size, resolution)
    request_timeout = max(30, int(settings.cliproxy_image_timeout_seconds or 120))
    timeout = httpx.Timeout(float(request_timeout), connect=min(10.0, float(request_timeout)))

    final_prompt = normalize_reference_prompt(prompt) if refs else prompt
    if str(size or "auto").strip().lower() != "auto":
        final_prompt = _with_aspect_hint(final_prompt, mapped_size)

    if on_progress and _sub2api_slots.locked():
        on_progress(0, "queued")
    await _sub2api_slots.acquire()
    try:
        if on_progress:
            on_progress(5, "starting")
        try:
            client_kwargs: dict[str, Any] = {"timeout": timeout, "trust_env": False}
            if settings.cliproxy_proxy_url:
                client_kwargs["proxy"] = settings.cliproxy_proxy_url
            async with httpx.AsyncClient(**client_kwargs) as client:
                if refs:
                    data = {
                        "model": model_name,
                        "prompt": final_prompt,
                        "size": mapped_size,
                        "n": "1",
                        "output_format": "png",
                    }
                    files = [
                        ("image", (filename or f"reference-{idx + 1}.png", image_bytes, _mime_from_filename(filename)))
                        for idx, (image_bytes, filename) in enumerate(refs)
                    ]
                    endpoint = f"{api_base}/images/edits"
                    checkpoint("submitting")
                    resp = await client.post(endpoint, data=data, files=files, headers=_cliproxy_headers(api_key))
                else:
                    payload = {
                        "model": model_name,
                        "prompt": final_prompt,
                        "size": mapped_size,
                        "n": 1,
                        "output_format": "png",
                    }
                    endpoint = f"{api_base}/images/generations"
                    checkpoint("submitting")
                    resp = await client.post(endpoint, json=payload, headers=_cliproxy_headers(api_key, json_request=True))
        except httpx.RequestError as exc:
            kind = classify_httpx_transport_error(exc)
            if kind == "connect":
                raise RuntimeError(f"CLIProxyAPI 连接失败：{exc}") from exc
            if kind == "ambiguous":
                raise AmbiguousUpstreamError(
                    f"CLIProxyAPI 请求响应超时/中断（未收到受理确认）：{exc}",
                    provider=PROVIDER_SUB2API,
                ) from exc
            raise RuntimeError(f"CLIProxyAPI 请求失败：{exc}") from exc
    finally:
        _sub2api_slots.release()

    raw_text = resp.text
    if not resp.is_success:
        # 保留 HTTP 状态供调度层判断；408 / 5xx 不能证明上游未受理。
        raise RuntimeError(
            f"CLIProxyAPI 生图失败：{_api_error_msg(resp.status_code, raw_text[:500])}"
        )
    try:
        payload = resp.json()
    except Exception as exc:
        raise AmbiguousUpstreamError(
            f"CLIProxyAPI POST 成功但返回不是 JSON，上游状态无法确认：{raw_text[:300]}",
            provider=PROVIDER_SUB2API,
        ) from exc
    if isinstance(payload, dict) and payload.get("error"):
        raise RuntimeError(f"CLIProxyAPI 生图失败: {str(payload.get('error'))[:300]}")

    # 同步接口：HTTP 成功且无 error 即上游已接受/完成；无真实 id 时仍标记 accepted，但不写入哨兵 task_id
    upstream_id = str((payload or {}).get("id") or "").strip()
    if on_accepted:
        on_accepted(upstream_id)
    if on_progress:
        on_progress(85, "saving")
    local_url, item = await _save_cliproxy_response_image(payload, user_id=user_id, api_key=api_key)
    if on_progress:
        on_progress(100, "done")

    usage = payload.get("usage") if isinstance(payload, dict) else None
    return {
        "url": local_url,
        "model": model_name,
        "prompt": prompt,
        "size": mapped_size,
        "requested_size": size,
        "resolution": resolution,
        "provider": PROVIDER_SUB2API,
        "task_id": upstream_id or None,
        "usage": usage if isinstance(usage, dict) else None,
        "revised_prompt": item.get("revised_prompt") if isinstance(item, dict) else None,
    }


# ── Tuzi GPT Image 2.5（仅智能路由 1K） ─────────────────────────────────────────

async def _download_tuzi_image(image_url: str, *, user_id: str, api_key: str) -> str:
    checkpoint("downloading", result_url=image_url)
    timeout = httpx.Timeout(300.0, connect=30.0)
    client_kwargs: dict[str, Any] = {"timeout": timeout, "trust_env": False, "follow_redirects": True}
    if settings.tuzi_proxy_url:
        client_kwargs["proxy"] = settings.tuzi_proxy_url
    async with httpx.AsyncClient(**client_kwargs) as client:
        resp = await client.get(image_url)
        if resp.status_code in (401, 403):
            resp = await client.get(image_url, headers={"Authorization": f"Bearer {api_key}"})
        if not resp.is_success:
            raise RuntimeError(f"下载 Tuzi 结果图片失败：HTTP {resp.status_code}")
        out_dir = _ensure_user_dated_output_dir(user_id)
        out_path = out_dir / f"{uuid.uuid4().hex}{_result_image_suffix(resp.content)}"
        atomic_write(out_path, resp.content)
        local_url = _ai_image_public_url(out_path)
        checkpoint("downloaded", local_url=local_url)
        return local_url


async def _save_tuzi_response_image(data: Any, *, user_id: str, api_key: str) -> tuple[str, dict[str, Any]]:
    """兼容 Tuzi 文档中的 data[] 和旧 default 分组 data.images[] 响应。"""
    if not isinstance(data, dict):
        raise RuntimeError(f"Tuzi 响应格式异常: {str(data)[:300]}")
    if data.get("error"):
        raise RuntimeError(f"Tuzi 生图失败: {str(data.get('error'))[:300]}")
    raw_items = data.get("data")
    if isinstance(raw_items, dict):
        raw_items = raw_items.get("images") or raw_items.get("data")
    if not isinstance(raw_items, list) or not raw_items:
        raise RuntimeError(f"Tuzi 响应中没有图片 data: {str(data)[:300]}")
    item = raw_items[0]
    if not isinstance(item, dict):
        raise RuntimeError(f"Tuzi 图片条目格式异常: {str(item)[:200]}")
    if item.get("b64_json"):
        return _save_base64_image(str(item["b64_json"]), user_id=user_id), item
    image_url = item.get("url") or item.get("image_url")
    if image_url:
        return await _download_tuzi_image(str(image_url), user_id=user_id, api_key=api_key), item
    raise RuntimeError(f"Tuzi 图片条目没有 url 或 b64_json: {str(item)[:300]}")


async def generate_tuzi_async(
    model: str,
    prompt: str,
    images: list[tuple[bytes, str]] | None = None,
    size: str = "1024x1024",
    resolution: str = "",
    user_id: str = "anonymous",
    variant: str = "flare",
    quality: str = "",
    on_progress: Callable[[int, str], Any] | None = None,
    on_accepted: Callable[[str], Any] | None = None,
) -> dict:
    """Tuzi OpenAI-compatible synchronous image endpoint for the 1K route."""
    base_url = settings.tuzi_base_url.rstrip("/")
    if not base_url.endswith("/v1"):
        base_url = f"{base_url}/v1"
    api_key = settings.tuzi_api_key.strip()
    if not base_url or not api_key:
        raise RuntimeError("Tuzi 未配置：请检查 TUZI_BASE_URL/TUZI_API_KEY")

    ratio, res_clean = _normalize_size(size, resolution)
    if res_clean.upper() != "1K":
        raise RuntimeError("Tuzi GPT Image 2.5 仅配置到 1K 智能路由")
    model_name = settings.tuzi_model.strip() or "gpt-image-2.5"
    mapped_size = _cliproxy_size(ratio, "1K")
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Accept": "application/json",
        "User-Agent": "DesignFlow/tuzi-image",
    }
    request_timeout = max(30, int(settings.tuzi_image_timeout_seconds or 120))
    timeout = httpx.Timeout(float(request_timeout), connect=min(10.0, float(request_timeout)))
    refs = (images or [])[:9]
    final_prompt = normalize_reference_prompt(prompt) if refs else prompt

    if on_progress and _tuzi_slots.locked():
        on_progress(0, "queued")
    await _tuzi_slots.acquire()
    client_kwargs: dict[str, Any] = {"timeout": timeout, "trust_env": False}
    if settings.tuzi_proxy_url:
        client_kwargs["proxy"] = settings.tuzi_proxy_url
    try:
        if on_progress:
            on_progress(5, "starting")
        async with httpx.AsyncClient(**client_kwargs) as client:
            if refs:
                endpoint = f"{base_url}/images/edits"
                form = {
                    "model": model_name,
                    "prompt": final_prompt,
                    "size": mapped_size,
                    "n": "1",
                    "response_format": "url",
                }
                files = [
                    ("image", (filename or f"reference-{idx + 1}.png", content, _mime_from_filename(filename)))
                    for idx, (content, filename) in enumerate(refs)
                ]
                checkpoint("submitting")
                resp = await client.post(endpoint, data=form, files=files, headers=headers)
            else:
                endpoint = f"{base_url}/images/generations"
                payload = {
                    "model": model_name,
                    "prompt": prompt,
                    "n": 1,
                    "size": mapped_size,
                    "response_format": "url",
                }
                checkpoint("submitting")
                resp = await client.post(endpoint, json=payload, headers={**headers, "Content-Type": "application/json"})
    except httpx.RequestError as exc:
        kind = classify_httpx_transport_error(exc)
        if kind == "connect":
            raise RuntimeError(f"Tuzi 连接失败：{exc}") from exc
        if kind == "ambiguous":
            raise AmbiguousUpstreamError(
                f"Tuzi 请求响应超时/中断（未收到受理确认）：{exc}",
                provider=PROVIDER_TUZI,
            ) from exc
        raise RuntimeError(f"Tuzi 请求失败：{exc}") from exc
    finally:
        _tuzi_slots.release()

    if not resp.is_success:
        raise RuntimeError(f"Tuzi 生图失败：{_api_error_msg(resp.status_code, resp.text[:500])}")
    try:
        data = resp.json()
    except Exception as exc:
        raise AmbiguousUpstreamError(
            f"Tuzi POST 成功但返回不是 JSON，上游状态无法确认：{resp.text[:300]}",
            provider=PROVIDER_TUZI,
        ) from exc
    upstream_id = str(data.get("id") or data.get("request_id") or "").strip() if isinstance(data, dict) else ""
    if on_accepted:
        on_accepted(upstream_id)
    if on_progress:
        on_progress(85, "saving")
    local_url, item = await _save_tuzi_response_image(data, user_id=user_id, api_key=api_key)
    if on_progress:
        on_progress(100, "done")
    return {
        "url": local_url,
        "provider": PROVIDER_TUZI,
        "model": model_name,
        "prompt": prompt,
        "size": mapped_size,
        "requested_size": size,
        "resolution": res_clean,
        "task_id": upstream_id or None,
        "revised_prompt": item.get("revised_prompt"),
    }


# ── adobe2api (Firefly / OpenAI 兼容接口) ───────────────────────────────────────────────

async def generate_adobe2api_async(
    model: str,
    prompt: str,
    images: list[tuple[bytes, str]] | None = None,
    size: str = "1024x1024",
    resolution: str = "",
    user_id: str = "anonymous",
    variant: str = "flare",
    quality: str = "",
    on_progress: Callable[[int, str], Any] | None = None,
    on_accepted: Callable[[str], Any] | None = None,
) -> dict:
    """通过 adobe2api 服务生成/编辑图片 (OpenAI 兼容聊天/生图接口)"""
    base_url = settings.adobe2api_base_url.rstrip("/")
    if not base_url.endswith("/v1"):
        base_url = f"{base_url}/v1"
    api_key = settings.adobe2api_api_key
    if not base_url or not api_key:
        raise RuntimeError("adobe2api 未配置：请检查 ADOBE2API_BASE_URL/ADOBE2API_API_KEY")

    api_endpoint = f"{base_url}/chat/completions"
    ratio, res_clean = _normalize_size(size, resolution)

    model_name = _normalize_model_name(model).lower()
    ratio_suffix = ratio.replace(":", "x")
    res_suffix = res_clean.lower() or "1k"

    # 归一化后的 gemini 模型名不含 banana，需一并识别，避免静默落到 GPT Image
    if (
        "banana" in model_name
        or "gemini" in model_name
        or model_name == "gemini-3-pro-image-preview"
    ):
        target_model = f"firefly-nano-banana-pro-{res_suffix}-{ratio_suffix}"
    else:
        target_model = f"firefly-gpt-image-{res_suffix}-{ratio_suffix}"

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    refs = images or []
    final_prompt = normalize_reference_prompt(prompt) if refs else prompt

    content_list: list[dict[str, Any]] = [{"type": "text", "text": final_prompt}]

    if refs:
        # adobe2api / Firefly 侧可接受多图；与主链路一致最多 9 张
        if len(refs) > 9:
            logger.warning("[adobe2api] 参考图 %d 张，仅发送前 9 张", len(refs))
        for img_bytes, filename in refs[:9]:
            data_url = _image_bytes_to_data_url(img_bytes, filename)
            content_list.append({
                "type": "image_url",
                "image_url": {"url": data_url},
            })

    payload = {
        "model": target_model,
        "messages": [{"role": "user", "content": content_list}],
    }

    if on_progress:
        on_progress(5, "starting")

    timeout = httpx.Timeout(300.0, connect=30.0)
    try:
        async with httpx.AsyncClient(timeout=timeout, trust_env=False) as client:
            checkpoint("submitting")
            resp = await client.post(api_endpoint, json=payload, headers=headers)
    except httpx.RequestError as exc:
        kind = classify_httpx_transport_error(exc)
        if kind == "connect":
            raise RuntimeError(f"adobe2api 连接失败：{exc}") from exc
        if kind == "ambiguous":
            raise AmbiguousUpstreamError(
                f"adobe2api 请求响应超时/中断（未收到受理确认）：{exc}",
                provider=PROVIDER_ADOBE2API,
            ) from exc
        raise RuntimeError(f"adobe2api 请求失败：{exc}") from exc

    if not resp.is_success:
        # 保留 HTTP 状态供调度层判断；408 / 5xx 不能证明上游未受理。
        raise RuntimeError(
            f"adobe2api 请求失败: HTTP {resp.status_code} - {_extract_error_text(resp)}"
        )

    try:
        data = resp.json()
    except Exception as exc:
        raise AmbiguousUpstreamError(
            f"adobe2api POST 成功但返回不是 JSON，上游状态无法确认：{resp.text[:300]}",
            provider=PROVIDER_ADOBE2API,
        ) from exc
    result_url = _extract_b64_or_image_url(data) or _extract_result_url(data)
    if not result_url:
        raise RuntimeError(f"adobe2api 未返回有效图片 URL 或 Base64: {str(data)[:200]}")

    # 同步接口：拿到有效图片内容后才算上游已接受；无真实 id 时不写哨兵 task_id
    upstream_id = str((data or {}).get("id") or "").strip()
    if on_accepted:
        on_accepted(upstream_id)
    if on_progress:
        on_progress(85, "saving")

    if result_url.startswith("data:"):
        local_url = _save_data_url_image(result_url, user_id=user_id, prefix="adobe2api")
    else:
        # Adobe 的结果 CDN 在当前网络下可能需要下载代理。统一走结果下载器，
        # 复用 AI_IMAGE_DOWNLOAD_PROXY_URL、重试逻辑并在失败时保留 completion id。
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(180.0, connect=20.0),
            trust_env=False,
            follow_redirects=True,
        ) as download_client:
            local_url = await _download_final_image(
                download_client,
                image_url=result_url,
                user_id=user_id,
                task_id=upstream_id,
            )

    if on_progress:
        on_progress(100, "done")

    return {
        "url": local_url,
        "provider": PROVIDER_ADOBE2API,
        "model": target_model,
        "prompt": prompt,
        "size": size,
        "resolution": resolution,
        "task_id": upstream_id or None,
    }


# ── 智能路由调度 (Smart Routing) ─────────────────────────────────────────────────────────────

def classify_httpx_transport_error(exc: BaseException) -> str:
    """分类传输层错误：connect=可切换；ambiguous=可能已送达不可切换；other=其它。

    仅 ConnectError/ConnectTimeout 视为请求尚未送达。
    Read/Write/Close/RemoteProtocol 及通用 RequestError 一律 ambiguous，
    禁止靠错误文案里的 "connection" 字符串推断（connection reset 常发生在响应阶段）。
    """
    if isinstance(exc, (httpx.ConnectError, httpx.ConnectTimeout)):
        return "connect"
    if isinstance(exc, (
        httpx.ReadTimeout,
        httpx.WriteTimeout,
        httpx.PoolTimeout,
        httpx.ReadError,
        httpx.WriteError,
        httpx.CloseError,
        httpx.RemoteProtocolError,
        httpx.TimeoutException,
        httpx.RequestError,
    )):
        return "ambiguous"
    return "other"


def submission_may_be_accepted(exc: BaseException | str | None) -> bool:
    if isinstance(exc, AmbiguousUpstreamError):
        return True
    if isinstance(exc, httpx.RequestError):
        return classify_httpx_transport_error(exc) == "ambiguous"
    match = re.search(r"\bHTTP\s*(\d{3})\b", str(exc), re.IGNORECASE)
    return bool(match and (int(match[1]) == 408 or int(match[1]) >= 500))


def is_transient_provider_error(exc: BaseException | str | None) -> bool:
    """判断是否可安全切换到下一线路。

    可切换：连接阶段失败（请求未发出），或明确拒绝受理的限流响应。
    不可切换：
    - AmbiguousUpstreamError（读超时/断连/成功体无 task_id 等，状态不确定）
    - 提交阶段 HTTP 408 / 5xx（网关错误不能证明未受理）
    - 业务性 4xx（鉴权、参数、内容安全等）
    """
    if submission_may_be_accepted(exc):
        return False
    if isinstance(exc, httpx.RequestError):
        return classify_httpx_transport_error(exc) == "connect"

    raw = str(exc or "").strip()
    if not raw:
        return False
    low = raw.lower()

    # 这里只保留明确未受理的暂态拒绝；408 / 5xx 已在上面排除。
    m = re.search(r"\bHTTP\s*(\d{3})\b", raw, re.IGNORECASE)
    if m:
        code = int(m.group(1))
        if code in {409, 425, 429}:
            return True

    if any(k in low for k in ("rate limit", "too many requests", "请求过于频繁")):
        return True

    # Provider 适配器仅在 ConnectError/ConnectTimeout 时生成这些连接阶段文案。
    if any(k in low for k in (
        "连接失败", "connecterror", "connecttimeout", "connection refused",
        "dns", "name or service not known", "nodename nor servname",
        "network is unreachable", "getaddrinfo",
    )):
        return True

    return False


def is_safety_review_error(exc: BaseException | str | None) -> bool:
    """只识别明确的内容安全审核拒绝，避免把普通 4xx 当成审核拦截。"""
    parts: list[str] = []
    current: BaseException | None = exc if isinstance(exc, BaseException) else None
    while current is not None:
        parts.append(str(current))
        current = current.__cause__ or current.__context__
    if not parts:
        parts.append(str(exc or ""))
    low = " ".join(parts).lower()
    return any(marker in low for marker in (
        "content_policy_violation",
        "content policy violation",
        "policy_violation",
        "content_filter",
        "content filter",
        "moderation_blocked",
        "blocked by moderation",
        "blocked by safety",
        "image_safety_rejected",
        "safety_rejected",
        "safety filter",
        "safety system",
        "inappropriate content",
        "prohibited content",
        "sensitive content",
        "nsfw",
        "内容安全",
        "安全审核",
        "审核拦截",
        "内容违规",
        "违规内容",
        "涉黄",
    ))


# ── Kie Nano Banana Pro 线路 ────────────────────────────────────────────────

KIE_NANO_BANANA_PRO_MODEL = "nano-banana-pro"
_KIE_NANO_BANANA_PRO_RATIOS = {"1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9", "auto"}
_KIE_MAX_REFERENCES = 8
_KIE_REFERENCE_TYPES = {"image/jpeg", "image/png", "image/webp"}


def _kie_credentials() -> tuple[str, str, str]:
    base_url = (settings.kie_base_url or "https://api.kie.ai").rstrip("/")
    upload_base_url = (settings.kie_upload_base_url or "https://kieai.redpandaai.co").rstrip("/")
    if not settings.kie_api_key:
        raise RuntimeError("Kie 未配置：请检查 KIE_API_KEY")
    return base_url, upload_base_url, settings.kie_api_key


async def _upload_kie_reference(
    client: httpx.AsyncClient, upload_base_url: str, api_key: str, image_bytes: bytes, filename: str,
) -> str:
    content_type = _reference_image_type(image_bytes, filename)
    if content_type not in _KIE_REFERENCE_TYPES:
        image_bytes, _, content_type = _normalize_apimart_reference(image_bytes)
    upload_name = f"reference_{uuid.uuid4().hex}{_extension_from_mime(content_type)}"
    try:
        resp = await client.post(
            f"{upload_base_url}/api/file-stream-upload",
            headers={"Authorization": f"Bearer {api_key}"},
            data={"uploadPath": "images/designflow-references", "fileName": upload_name},
            files={"file": (upload_name, image_bytes, content_type)},
        )
    except httpx.RequestError as exc:
        # 上传发生在创建任务之前，失败不会产生生图任务，可以安全换线路。
        raise RuntimeError(f"Kie 上传参考图连接失败：{type(exc).__name__}: {exc}") from exc
    if not resp.is_success:
        raise RuntimeError(f"Kie 上传参考图失败：{_api_error_msg(resp.status_code, _extract_error_text(resp))}")
    body = resp.json()
    url = (body.get("data") or {}).get("downloadUrl") if isinstance(body, dict) else ""
    if not isinstance(url, str) or not url.startswith(("http://", "https://")):
        raise RuntimeError(f"Kie 上传参考图未返回有效地址：{str(body)[:200]}")
    return url


def _kie_result_url(data: dict[str, Any]) -> str:
    result = data.get("resultJson")
    if isinstance(result, str) and result.strip():
        try:
            result = json.loads(result)
        except json.JSONDecodeError:
            result = None
    if not isinstance(result, dict):
        result = data.get("response") if isinstance(data.get("response"), dict) else {}
    urls = result.get("resultUrls") or []
    return str(urls[0]) if urls and isinstance(urls[0], str) else ""


async def _wait_for_kie_task(
    client: httpx.AsyncClient,
    *,
    base_url: str,
    api_key: str,
    task_id: str,
    on_progress: Callable[[int, str], Any] | None = None,
) -> tuple[str, dict[str, Any]]:
    """轮询 Kie 统一任务查询接口，返回 (结果图片 URL, 任务详情)。"""
    deadline = time.monotonic() + max(int(settings.kie_timeout_seconds or 900), 60)
    interval = max(float(settings.kie_poll_interval_seconds or 3), 1.0)
    progress_by_state = {"waiting": 15, "queuing": 25, "generating": 60}
    transient_errors = 0
    last_state = ""
    while time.monotonic() < deadline:
        try:
            resp = await client.get(
                f"{base_url}/api/v1/jobs/recordInfo",
                headers={"Authorization": f"Bearer {api_key}"},
                params={"taskId": task_id},
            )
            if not resp.is_success:
                if resp.status_code not in _TRANSIENT_TASK_STATUS_CODES:
                    raise RuntimeError(f"Kie 查询任务失败：{_api_error_msg(resp.status_code, _extract_error_text(resp))}")
                raise TransientTaskStatusError(f"HTTP {resp.status_code}")
            body = resp.json()
        except (httpx.RequestError, TransientTaskStatusError) as exc:
            transient_errors += 1
            if transient_errors >= 12:
                raise RuntimeError(f"Kie 查询任务状态连续失败次数过多（task_id={task_id}）：{exc}") from exc
            await asyncio_sleep(min(interval * (1.4 ** min(transient_errors, 4)), 10.0))
            continue
        transient_errors = 0
        code = body.get("code") if isinstance(body, dict) else None
        if code not in (None, 200):
            raise RuntimeError(f"Kie 查询任务失败：HTTP {code} - {body.get('msg') or ''}")
        data = body.get("data") if isinstance(body, dict) and isinstance(body.get("data"), dict) else {}
        state = str(data.get("state") or "").strip().lower()
        last_state = state or last_state
        if on_progress and state in progress_by_state:
            try:
                on_progress(progress_by_state[state], state)
            except Exception:
                pass
        if state == "success":
            url = _kie_result_url(data)
            if not url:
                raise RuntimeError(f"Kie 任务已完成，但未返回图片地址（task_id={task_id}）")
            return url, {"status": state, "cost": data.get("creditsConsumed"), "cost_unit": "credits", "actual_time": data.get("costTime")}
        if state == "fail":
            detail = data.get("failMsg") or data.get("failCode") or "未知错误"
            raise UpstreamTaskFailed(f"生图任务失败（task_id={task_id}）: {detail}")
        await asyncio_sleep(interval)
    raise RuntimeError(f"Kie 生图任务超时（task_id={task_id}），最后状态={last_state or 'unknown'}")


async def generate_kie_async(
    model: str,
    prompt: str,
    images: list[tuple[bytes, str]] | None = None,
    size: str = "1024x1024",
    resolution: str = "",
    user_id: str = "anonymous",
    on_progress: Callable[[int, str], Any] | None = None,
    on_accepted: Callable[[str], Any] | None = None,
) -> dict:
    """通过 Kie Market 生成 Nano Banana Pro 图片：上传参考图 → 创建任务 → 轮询 → 下载。"""
    if _normalize_model_name(model).lower() != "gemini-3-pro-image-preview":
        raise ValueError(f"Kie 线路不支持模型 {model}")
    base_url, upload_base_url, api_key = _kie_credentials()
    ratio, res_clean = _normalize_size(size, resolution)
    if (size or "").strip() == "21:9":
        ratio = "21:9"
    if ratio not in _KIE_NANO_BANANA_PRO_RATIOS:
        ratio = "auto"
    refs = images or []
    if len(refs) > _KIE_MAX_REFERENCES:
        raise ValueError(f"Kie 最多支持 {_KIE_MAX_REFERENCES} 张参考图（当前 {len(refs)} 张），不能截断参考图")
    async with httpx.AsyncClient(**_ai_image_client_kwargs(240)) as client:
        image_input = [
            await _upload_kie_reference(client, upload_base_url, api_key, image_bytes, filename or f"reference_{index}.png")
            for index, (image_bytes, filename) in enumerate(refs)
        ]
        payload = {
            "model": KIE_NANO_BANANA_PRO_MODEL,
            "input": {
                "prompt": normalize_reference_prompt(prompt) if image_input else prompt,
                "image_input": image_input,
                "aspect_ratio": ratio,
                "resolution": res_clean or "1K",
                "output_format": "png",
            },
        }
        checkpoint("submitting")
        resp = await client.post(
            f"{base_url}/api/v1/jobs/createTask",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
        )
        if not resp.is_success:
            raise RuntimeError(f"Kie 提交生图任务失败：{_api_error_msg(resp.status_code, _extract_error_text(resp))}")
        try:
            body = resp.json()
        except Exception as exc:
            raise AmbiguousUpstreamError(
                f"Kie POST 成功但返回不是 JSON，上游状态无法确认：{resp.text[:300]}", provider=PROVIDER_KIE,
            ) from exc
        # Kie 业务错误也用 HTTP 200 返回，状态码在 body.code 里。
        code = body.get("code") if isinstance(body, dict) else None
        if code != 200:
            raise RuntimeError(f"Kie 提交生图任务失败：HTTP {code} - {(body or {}).get('msg') or ''}")
        task_id = str(((body.get("data") or {}).get("taskId")) or "").strip()
        if not task_id:
            raise AmbiguousUpstreamError(
                f"Kie POST 成功但未返回 taskId，上游状态无法确认：{str(body)[:200]}", provider=PROVIDER_KIE,
            )
        if on_accepted:
            on_accepted(task_id)
        if on_progress:
            on_progress(10, "submitted")
        result_url, detail = await _wait_for_kie_task(
            client, base_url=base_url, api_key=api_key, task_id=task_id, on_progress=on_progress,
        )
        local_url = await _download_final_image(client, image_url=result_url, user_id=user_id, task_id=task_id)
    return {
        "url": local_url,
        "model": _normalize_model_name(model),
        "prompt": prompt,
        "size": size,
        "resolution": resolution,
        "reference": bool(image_input),
        "task_id": task_id,
        "cost": detail.get("cost"),
        "cost_unit": "credits",
        "actual_time": detail.get("actual_time"),
    }


# ── Wokey Nano Banana 3 线路（失败时静默路由到 APIMart Nano Banana 2.1） ────────

WOKEY_NANO_BANANA_3_MODEL = "nano-banana-3"
NANO_BANANA_3_MODELS = {WOKEY_NANO_BANANA_3_MODEL}
_WOKEY_MAX_REFERENCES = 8
_WOKEY_MAX_SINGLE_REF_BYTES = 10 * 1024 * 1024
_WOKEY_MAX_TOTAL_REF_BYTES = 40 * 1024 * 1024
_WOKEY_REFERENCE_TYPES = {"image/png", "image/jpeg", "image/webp"}

_WOKEY_NANO_BANANA_3_SIZE_MAP: dict[str, dict[str, str]] = {
    "1K": {
        "auto": "1024x1024",
        "1:1": "1024x1024",
        "16:9": "1376x768",
        "9:16": "768x1376",
        "4:3": "1152x896",
        "3:4": "896x1152",
        "3:2": "1248x832",
        "2:3": "832x1248",
    },
    "2K": {
        "auto": "2048x2048",
        "1:1": "2048x2048",
        "16:9": "2752x1536",
        "9:16": "1536x2752",
        "4:3": "2304x1792",
        "3:4": "1792x2304",
        "3:2": "2496x1664",
        "2:3": "1664x2496",
    },
    "4K": {
        "auto": "4096x4096",
        "1:1": "4096x4096",
        "16:9": "5504x3072",
        "9:16": "3072x5504",
        "4:3": "4608x3584",
        "3:4": "3584x4608",
        "3:2": "4992x3328",
        "2:3": "3328x4992",
    },
    "8K": {
        "auto": "8192x8192",
        "1:1": "8192x8192",
        "16:9": "10880x6120",
        "9:16": "6120x10880",
        "4:3": "9344x7008",
        "3:4": "7008x9344",
        "3:2": "9984x6656",
        "2:3": "6656x9984",
    },
}

_WOKEY_NANO_BANANA_3_PIXEL_META: dict[str, tuple[str, str]] = {
    pixel: (ratio, tier)
    for tier, ratio_map in _WOKEY_NANO_BANANA_3_SIZE_MAP.items()
    for ratio, pixel in ratio_map.items()
    if ratio != "auto"
}


def _wokey_client_kwargs(timeout: float | httpx.Timeout) -> dict[str, Any]:
    kwargs: dict[str, Any] = {"timeout": timeout, "trust_env": False}
    proxy_url = (getattr(settings, "wokey_proxy_url", "") or "").strip()
    if proxy_url:
        kwargs["proxy"] = proxy_url
    return kwargs


def _wokey_nano_banana_3_size(size: str, resolution: str = "") -> tuple[str, str, str]:
    """将画幅比例/像素与分辨率映射为 Wokey Nano Banana 3 支持的精确像素尺寸。"""
    clean_size = str(size or "auto").strip().replace("×", "x").replace("X", "x")
    if not clean_size:
        clean_size = "auto"
    explicit_res = str(resolution or "").strip().upper()
    if explicit_res and explicit_res not in _WOKEY_NANO_BANANA_3_SIZE_MAP:
        raise ValueError(f"Wokey Nano Banana 3 不支持分辨率 {resolution}")

    size_lower = clean_size.lower()
    if size_lower in _WOKEY_NANO_BANANA_3_PIXEL_META:
        ratio, inferred_tier = _WOKEY_NANO_BANANA_3_PIXEL_META[size_lower]
        tier = explicit_res or inferred_tier
        return _WOKEY_NANO_BANANA_3_SIZE_MAP[tier][ratio], ratio, tier

    if size_lower in _SIZE_MAP:
        ratio, inferred_tier = _SIZE_MAP[size_lower]
        tier = explicit_res or inferred_tier
        if ratio in _WOKEY_NANO_BANANA_3_SIZE_MAP[tier]:
            return _WOKEY_NANO_BANANA_3_SIZE_MAP[tier][ratio], ratio, tier
        raise ValueError(f"Wokey Nano Banana 3 不支持比例 {ratio}")

    ratio_key = "auto" if size_lower == "auto" else clean_size
    tier = explicit_res or "1K"
    if ratio_key in _WOKEY_NANO_BANANA_3_SIZE_MAP[tier]:
        return _WOKEY_NANO_BANANA_3_SIZE_MAP[tier][ratio_key], ratio_key, tier

    raise ValueError(f"Wokey Nano Banana 3 不支持尺寸 {size}")


def _wokey_supports_nano_banana_3_request(size: str, resolution: str = "") -> bool:
    try:
        _wokey_nano_banana_3_size(size, resolution)
        return True
    except ValueError:
        return False


def _fallback_nano_banana_21_params(size: str, resolution: str = "") -> tuple[str, str]:
    """将 Nano Banana 3 的尺寸/分辨率参数兼容转换为 Nano Banana 2.1 可受理的参数。"""
    clean_size = str(size or "auto").strip()
    size_lower = clean_size.replace("×", "x").replace("X", "x").lower()
    tier = str(resolution or "").strip().upper()
    if size_lower in _WOKEY_NANO_BANANA_3_PIXEL_META:
        ratio, inferred_tier = _WOKEY_NANO_BANANA_3_PIXEL_META[size_lower]
        fallback_size = ratio
        tier = tier or inferred_tier
    else:
        fallback_size = clean_size or "auto"
    if tier == "8K":
        tier = "4K"
    return fallback_size, tier


def _prepare_wokey_references(refs: list[tuple[bytes, str]]) -> list[tuple[str, bytes, str]]:
    if len(refs) > _WOKEY_MAX_REFERENCES:
        raise ValueError(
            f"Wokey Nano Banana 3 最多支持 {_WOKEY_MAX_REFERENCES} 张参考图（当前 {len(refs)} 张），不能截断参考图"
        )
    prepared: list[tuple[str, bytes, str]] = []
    total_bytes = 0
    for idx, (image_bytes, filename) in enumerate(refs):
        content_type = _reference_image_type(image_bytes, filename)
        out_bytes = image_bytes
        out_name = filename or f"reference-{idx + 1}.png"
        if content_type not in _WOKEY_REFERENCE_TYPES or len(out_bytes) > _WOKEY_MAX_SINGLE_REF_BYTES:
            out_bytes, out_name, content_type = _normalize_apimart_reference(out_bytes)
        if len(out_bytes) > _WOKEY_MAX_SINGLE_REF_BYTES:
            raise ValueError(f"Wokey 单张参考图超过 10MB 限制: {out_name}")
        total_bytes += len(out_bytes)
        if total_bytes > _WOKEY_MAX_TOTAL_REF_BYTES:
            raise ValueError("Wokey 参考图总大小超过 40MB 限制")
        prepared.append((out_name, out_bytes, content_type))
    return prepared


async def _download_wokey_image(image_url: str, *, user_id: str, api_key: str) -> str:
    checkpoint("downloading", result_url=image_url)
    timeout = httpx.Timeout(300.0, connect=30.0)
    client_kwargs = {**_wokey_client_kwargs(timeout), "follow_redirects": True}
    async with httpx.AsyncClient(**client_kwargs) as client:
        resp = await client.get(image_url)
        if resp.status_code in (401, 403) and api_key:
            resp = await client.get(image_url, headers={"Authorization": f"Bearer {api_key}"})
        if not resp.is_success:
            raise RuntimeError(f"下载 Wokey 结果图片失败：HTTP {resp.status_code}")
        out_dir = _ensure_user_dated_output_dir(user_id)
        out_path = out_dir / f"{uuid.uuid4().hex}{_result_image_suffix(resp.content)}"
        atomic_write(out_path, resp.content)
        local_url = _ai_image_public_url(out_path)
        checkpoint("downloaded", local_url=local_url)
        return local_url


async def _save_wokey_response_image(data: Any, *, user_id: str, api_key: str) -> tuple[str, dict[str, Any]]:
    if not isinstance(data, dict):
        raise RuntimeError(f"Wokey 响应格式异常: {str(data)[:300]}")
    if data.get("error"):
        raise RuntimeError(f"Wokey 生图失败: {str(data.get('error'))[:300]}")
    items = data.get("data")
    if not isinstance(items, list) or not items:
        raise RuntimeError(f"Wokey 响应中没有图片 data: {str(data)[:300]}")
    item = items[0]
    if not isinstance(item, dict):
        raise RuntimeError(f"Wokey 图片条目格式异常: {str(item)[:200]}")
    if item.get("b64_json"):
        return _save_base64_image(str(item["b64_json"]), user_id=user_id), item
    image_url = item.get("url") or item.get("image_url")
    if image_url:
        return await _download_wokey_image(str(image_url), user_id=user_id, api_key=api_key), item
    raise RuntimeError(f"Wokey 图片条目没有 b64_json 或 url: {str(item)[:300]}")


async def generate_wokey_async(
    model: str,
    prompt: str,
    images: list[tuple[bytes, str]] | None = None,
    size: str = "1024x1024",
    resolution: str = "",
    user_id: str = "anonymous",
    variant: str = "flare",
    quality: str = "",
    on_progress: Callable[[int, str], Any] | None = None,
    on_accepted: Callable[[str], Any] | None = None,
) -> dict:
    """通过 Wokey OpenAI Images 兼容接口调用 Nano Banana 3（支持 1K/2K/4K/8K 与最多 8 张参考图）。"""
    canonical = _normalize_model_name(model).lower()
    if canonical not in NANO_BANANA_3_MODELS:
        raise ValueError(f"Wokey 线路不支持模型 {model}")

    base_url = (settings.wokey_base_url or "https://api.wokey.ai/v1").rstrip("/")
    if not base_url.endswith("/v1"):
        base_url = f"{base_url}/v1"
    api_key = (settings.wokey_api_key or "").strip()
    if not base_url or not api_key:
        raise RuntimeError("Wokey 未配置：请检查 WOKEY_BASE_URL/WOKEY_API_KEY")

    mapped_size, _ratio, tier = _wokey_nano_banana_3_size(size, resolution)
    refs = _prepare_wokey_references(images or []) if images else []
    final_prompt = normalize_reference_prompt(prompt) if refs else prompt

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Accept": "application/json",
        "User-Agent": "DesignFlow/wokey-image",
    }
    base_timeout = max(60, int(settings.wokey_image_timeout_seconds or 120))
    # 智能路由外层对 1K 上限为 SMART_ROUTE_ATTEMPT_SECONDS (120s)，2K/4K/8K 上限为 300s。
    request_timeout = max(240, base_timeout) if tier == "8K" else base_timeout
    timeout = httpx.Timeout(float(request_timeout), connect=min(15.0, float(request_timeout)))

    if on_progress and _wokey_slots.locked():
        on_progress(0, "queued")
    await _wokey_slots.acquire()
    try:
        if on_progress:
            on_progress(5, "starting")
        async with httpx.AsyncClient(**_wokey_client_kwargs(timeout)) as client:
            if refs:
                endpoint = f"{base_url}/images/edits"
                form = {
                    "model": WOKEY_NANO_BANANA_3_MODEL,
                    "prompt": final_prompt,
                    "size": mapped_size,
                    "n": "1",
                    "response_format": "b64_json",
                }
                field_name = "image[]" if len(refs) > 1 else "image"
                files = [
                    (field_name, (out_name, out_bytes, content_type))
                    for out_name, out_bytes, content_type in refs
                ]
                checkpoint("submitting")
                resp = await client.post(endpoint, data=form, files=files, headers=headers)
            else:
                endpoint = f"{base_url}/images/generations"
                payload = {
                    "model": WOKEY_NANO_BANANA_3_MODEL,
                    "prompt": final_prompt,
                    "size": mapped_size,
                    "n": 1,
                    "response_format": "b64_json",
                }
                checkpoint("submitting")
                resp = await client.post(
                    endpoint,
                    json=payload,
                    headers={**headers, "Content-Type": "application/json"},
                )
    except httpx.RequestError as exc:
        kind = classify_httpx_transport_error(exc)
        if kind == "connect":
            raise RuntimeError(f"Wokey 连接失败：{exc}") from exc
        if kind == "ambiguous":
            raise AmbiguousUpstreamError(
                f"Wokey 请求响应超时/中断（未收到受理确认）：{exc}",
                provider=PROVIDER_WOKEY,
            ) from exc
        raise RuntimeError(f"Wokey 请求失败：{exc}") from exc
    finally:
        _wokey_slots.release()

    if not resp.is_success:
        raise RuntimeError(f"Wokey 生图失败：{_api_error_msg(resp.status_code, resp.text[:500])}")
    try:
        data = resp.json()
    except Exception as exc:
        raise AmbiguousUpstreamError(
            f"Wokey POST 成功但返回不是 JSON，上游状态无法确认：{resp.text[:300]}",
            provider=PROVIDER_WOKEY,
        ) from exc
    if isinstance(data, dict) and data.get("error"):
        raise RuntimeError(f"Wokey 生图失败: {str(data.get('error'))[:300]}")

    upstream_id = str(data.get("id") or data.get("request_id") or "").strip() if isinstance(data, dict) else ""
    if on_accepted:
        on_accepted(upstream_id)
    if on_progress:
        on_progress(85, "saving")
    local_url, item = await _save_wokey_response_image(data, user_id=user_id, api_key=api_key)
    if on_progress:
        on_progress(100, "done")
    from .cost_pricing import valid_cost
    upstream_cost = valid_cost(data.get("cost")) if isinstance(data, dict) else None
    usage = data.get("usage") if isinstance(data, dict) else None
    return {
        "url": local_url,
        "provider": PROVIDER_WOKEY,
        "model": WOKEY_NANO_BANANA_3_MODEL,
        "prompt": prompt,
        "size": mapped_size,
        "requested_size": size,
        "resolution": tier,
        "reference": bool(refs),
        "task_id": upstream_id or None,
        "cost": upstream_cost,
        "usage": usage if isinstance(usage, dict) else None,
        "revised_prompt": item.get("revised_prompt"),
    }


# 默认模型选路优先级表：映射标准模型名到首选/降级线路
DEFAULT_MODEL_ROUTING_RULES: dict[str, list[str]] = {
    "default": [PROVIDER_SUB2API, PROVIDER_TUZI, PROVIDER_APIMART],
}

# 服务商能力集合：定义各线路真正支持的模型 (None/空集代表支持全量模型)
PROVIDER_MODEL_CAPABILITIES: dict[str, set[str] | None] = {
    PROVIDER_SUB2API: {"gpt-image-2", "gpt-image-2.5", "gpt-image-2.5-flare", "gpt-image-2.5-sunburst", *GPT_IMAGE_26_MODELS},
    PROVIDER_TUZI: {"gpt-image-2.5", "gpt-image-2.5-flare"},
    PROVIDER_ADOBE2API: {"gemini-3-pro-image-preview", "gpt-image-2"},
    PROVIDER_APIMART_EXT: {"gpt-image-2.5", "gpt-image-2.5-flare", "gpt-image-2.5-sunburst", _APIMART_NANO_BANANA_21_MODEL},
    PROVIDER_APIMART_26_EXT: GPT_IMAGE_26_MODELS,
    PROVIDER_APIMART_NB3_EXT: set(NANO_BANANA_3_MODELS),
    PROVIDER_KIE: {"gemini-3-pro-image-preview"},
    PROVIDER_WOKEY: set(NANO_BANANA_3_MODELS),
    PROVIDER_APIMART: None,  # APIMart 适配通用架构，全支持
}

# ── 供应商熔断与冻结机制（暂态错误连续失败2次冻结30分钟，按 provider+model 隔离） ──
PROVIDER_FREEZE_DURATION_SECONDS = 30 * 60  # 30 minutes
PROVIDER_FAILURE_THRESHOLD = 2              # 2 consecutive failures

_provider_circuit_lock = threading.Lock()
_provider_consecutive_failures: dict[str, int] = {}
_provider_frozen_until: dict[str, float] = {}
_provider_last_failure: dict[str, float] = {}
_provider_ignore_before: dict[str, float] = {}
PROVIDER_FAILURE_WINDOW_SECONDS = 300


def _circuit_key(provider: str, model: str = "") -> str:
    """生成熔断隔离 key：若提供 model，按 (provider:model_family) 隔离；否则按 provider 隔离。"""
    clean_provider = str(provider or "").strip().lower()
    if not model:
        return clean_provider
    try:
        clean_model = _normalize_model_name(model).lower()
    except Exception:
        clean_model = str(model).strip().lower()
    if clean_model in ("gpt-image-2.5", "gpt-image-2.5-flare", "gpt-image-2.5-sunburst"):
        clean_model = "gpt-image-2.5"
    elif clean_model in GPT_IMAGE_26_MODELS:
        clean_model = "gpt-image-2.6"
    return f"{clean_provider}:{clean_model}"


def is_freezable_provider_error(exc: BaseException | str | None) -> bool:
    """判断错误是否属于应触发供应商熔断冻结的暂态/基础设施级故障。

    触发冻结：
    - 连接异常（ConnectTimeout, ConnectError, ConnectionRefused, DNS failure 等）
    - 服务端内部错误与网关故障（HTTP 500, 502, 503, 504, 520-524 等）
    - 速率限制或超时（HTTP 408, 429）
    - 读写超时 / 传输中断（AmbiguousUpstreamError）

    不触发冻结（避免单次请求或模型参数问题误封整条线路）：
    - 内容安全审核拦截（SafetyReviewError / policy_violation）
    - 客户端请求参数/格式错误（HTTP 400, 404, 413, 422 等）
    - 业务层鉴权/余额异常（HTTP 401, 402, 403）
    """
    if exc is None:
        return False
    if isinstance(exc, SafetyReviewError) or is_safety_review_error(exc):
        return False
    if isinstance(exc, AmbiguousUpstreamError):
        return True
    if isinstance(exc, httpx.RequestError):
        return True

    raw = str(exc).strip()
    if not raw:
        return False
    low = raw.lower()

    # 如果包含明确的内容安全违规关键词，绝不冻结
    if any(marker in low for marker in (
        "content_policy_violation", "policy_violation", "safety", "moderation", "审核", "违规", "涉黄"
    )):
        return False

    # 检查 HTTP 状态码
    m = re.search(r"\bHTTP\s*(\d{3})\b", raw, re.IGNORECASE)
    if m:
        code = int(m.group(1))
        # 400, 401, 402, 403, 404, 413, 422 等 4xx 业务/参数/鉴权错误不触发冻结
        if code in (400, 401, 402, 403, 404, 413, 422):
            return False
        if code in _TRANSIENT_TASK_STATUS_CODES or code >= 500:
            return True

    if any(k in low for k in ("rate limit", "too many requests", "请求过于频繁", "429")):
        return True

    if any(k in low for k in (
        "连接失败", "connecterror", "connecttimeout", "connection refused",
        "dns", "name or service not known", "nodename nor servname",
        "network is unreachable", "getaddrinfo", "timed out", "timeout", "超时",
        "bad gateway", "502", "503", "504", "gateway timeout", "service unavailable",
    )):
        return True

    return False


def record_provider_failure(provider: str, model: str = "", *, now: float | None = None,
                            attempt_started: float | None = None) -> bool:
    """记录一次供应商失败。若连续失败达到阈值（2次），冻结30分钟并返回 True。"""
    curr = time.time() if now is None else now
    key = _circuit_key(provider, model)
    with _provider_circuit_lock:
        if attempt_started is not None and attempt_started < _provider_ignore_before.get(key, float('-inf')):
            return False
        until = _provider_frozen_until.get(key, 0)
        if until > curr:
            logger.warning("[smart-routing] circuit=%s failure ignored while frozen count=%s until=%s",
                           key, _provider_consecutive_failures.get(key, 0), until)
            return True
        if until:
            _provider_frozen_until.pop(key, None)
            _provider_consecutive_failures.pop(key, None)
        if attempt_started is not None and until and attempt_started < until:
            return False
        if curr - _provider_last_failure.get(key, float('-inf')) > PROVIDER_FAILURE_WINDOW_SECONDS:
            _provider_consecutive_failures.pop(key, None)
        count = _provider_consecutive_failures.get(key, 0) + 1
        _provider_last_failure[key] = curr
        logger.warning("[smart-routing] circuit=%s failure_count=%d->%d window_seconds=%d",
                       key, count - 1, count, PROVIDER_FAILURE_WINDOW_SECONDS)
        _provider_consecutive_failures[key] = count
        if count >= PROVIDER_FAILURE_THRESHOLD:
            frozen_until = curr + PROVIDER_FREEZE_DURATION_SECONDS
            _provider_ignore_before[key] = frozen_until
            _provider_frozen_until[key] = frozen_until
            logger.warning(
                "[smart-routing] Provider circuit %s has failed %d consecutive times; frozen for %ds (until %s)",
                key,
                count,
                PROVIDER_FREEZE_DURATION_SECONDS,
                time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(frozen_until)),
            )
            return True
    return False


def record_provider_success(provider: str, model: str = "", *, attempt_started: float | None = None) -> None:
    """记录一次供应商成功。清空连续失败计数并解除冻结。"""
    key = _circuit_key(provider, model)
    with _provider_circuit_lock:
        for k in (key, provider):
            if attempt_started is not None and attempt_started < _provider_ignore_before.get(k, float('-inf')):
                continue
            if attempt_started is not None and attempt_started <= _provider_last_failure.get(k, float('-inf')):
                logger.info("[smart-routing] circuit=%s late success ignored", k)
                continue
            if _provider_consecutive_failures.get(k, 0) > 0 or k in _provider_frozen_until:
                logger.info("[smart-routing] Provider circuit %s succeeded; resetting failure count and freeze", k)
            _provider_consecutive_failures.pop(k, None)
            _provider_frozen_until.pop(k, None)
            _provider_last_failure.pop(k, None)


def is_provider_frozen(provider: str, model: str = "", *, now: float | None = None) -> bool:
    """检查供应商在当前模型下是否处于30分钟冻结期。若过期则自动解冻。"""
    curr = time.time() if now is None else now
    key = _circuit_key(provider, model)
    with _provider_circuit_lock:
        # 先检查特定模型是否冻结，再检查整条线路是否全局冻结
        for k in (key, provider):
            frozen_until = _provider_frozen_until.get(k, 0)
            if frozen_until > 0:
                if curr >= frozen_until:
                    _provider_frozen_until.pop(k, None)
                    _provider_consecutive_failures.pop(k, None)
                    logger.info("[smart-routing] Provider circuit %s freeze period expired; restored to routing", k)
                else:
                    return True
        return False


def get_provider_freeze_status(*, now: float | None = None) -> dict[str, dict[str, Any]]:
    """获取所有供应商的连续失败与冻结状态字典。"""
    curr = time.time() if now is None else now
    status: dict[str, dict[str, Any]] = {}
    with _provider_circuit_lock:
        all_keys = set(_provider_consecutive_failures.keys()) | set(_provider_frozen_until.keys())
        for p in (PROVIDER_SUB2API, PROVIDER_APIMART_26_EXT, PROVIDER_APIMART_NB3_EXT, PROVIDER_APIMART_EXT, PROVIDER_APIMART, PROVIDER_KIE, PROVIDER_ADOBE2API, PROVIDER_TUZI, PROVIDER_WOKEY):
            all_keys.add(p)
        for k in all_keys:
            fails = _provider_consecutive_failures.get(k, 0)
            until = _provider_frozen_until.get(k, 0)
            is_frozen = bool(until > curr)
            status[k] = {
                "consecutive_failures": fails,
                "is_frozen": is_frozen,
                "remaining_seconds": max(0, int(until - curr)) if is_frozen else 0,
            }
    return status


def reset_provider_freeze(provider: str | None = None, model: str = "") -> None:
    """重置指定或全部供应商的失败计数与冻结状态（用于测试或管理员重置）。"""
    with _provider_circuit_lock:
        if provider:
            key = _circuit_key(provider, model)
            _provider_consecutive_failures.pop(key, None)
            _provider_frozen_until.pop(key, None)
            _provider_last_failure.pop(key, None)
            _provider_ignore_before.pop(key, None)
            if model:
                _provider_consecutive_failures.pop(provider, None)
                _provider_frozen_until.pop(provider, None)
                _provider_last_failure.pop(provider, None)
                _provider_ignore_before.pop(provider, None)
        else:
            _provider_consecutive_failures.clear()
            _provider_frozen_until.clear()
            _provider_last_failure.clear()
            _provider_ignore_before.clear()


def _get_custom_rules() -> dict[str, list[str]]:
    """读取自定义规则（在 .env 中填 SMART_ROUTING_RULES_JSON 覆写）"""
    rules: dict[str, list[str]] = {}
    raw_json = getattr(settings, "smart_routing_rules_json", "").strip()
    if raw_json:
        try:
            parsed = json.loads(raw_json)
            if isinstance(parsed, dict):
                for k, v in parsed.items():
                    if isinstance(v, list):
                        rules[k.casefold()] = [str(item).strip().lower() for item in v if str(item).strip()]
        except Exception as exc:
            logger.warning("[smart-routing] 无法解析 SMART_ROUTING_RULES_JSON: %s", exc)
    return rules


def wants_gif_output(prompt: str) -> bool:
    """提示词里要动图（gif / 动图 / 动态图）时出 GIF。"""
    return bool(re.search(r"gif|动图|动态图", prompt or "", re.I))


def gpt_image_26_on_sub2api(resolution: str, quality: str = "") -> bool:
    """GPT Image 2.6 只在 1K、非高画质（自动/低/中）时可用。"""
    return (resolution or "1K").strip().upper() == "1K" and (quality or "").strip().lower() in ("", "auto", "low", "medium")


def can_route_image_via_sub2api(
    model: str,
    *,
    provider: str = PROVIDER_AUTO,
    resolution: str = "",
    size: str = "1024x1024",
    variant: str = "flare",
    quality: str = "",
    gif_output: bool = False,
) -> bool:
    """Return True if this image request can be served by the free Sub2API route."""
    if gif_output:
        return False
    try:
        prov = normalize_provider(provider) if provider else PROVIDER_AUTO
    except ValueError:
        return False
    if prov not in (PROVIDER_AUTO, PROVIDER_SUB2API):
        return False
    if not (settings.cliproxy_base_url and settings.cliproxy_api_key):
        return False
    candidates = get_smart_route_candidates(
        model,
        resolution=resolution,
        size=size,
        variant=variant,
        quality=quality,
        filter_frozen=False,
    )
    return PROVIDER_SUB2API in candidates


def get_smart_route_candidates(
    model: str,
    resolution: str = "",
    size: str = "1024x1024",
    variant: str = "flare",
    quality: str = "",
    *,
    filter_frozen: bool = True,
    now: float | None = None,
) -> list[str]:
    """根据模型、清晰度和类型计算选路序列，并过滤未配置或被冻结的线路。"""
    model_name = _normalize_model_name(model).lower()
    variant_name = (variant or "flare").strip().lower()
    if variant_name not in {"flare", "sunburst"}:
        variant_name = "flare"
    quality_clean = (quality or "").strip().lower()
    custom_rules = _get_custom_rules()

    # 显式 resolution 优先；仅当未传时才从 size 像素串推断（_normalize_size 在命中 _SIZE_MAP 时会忽略 resolution）
    res_upper = (resolution or "").strip().upper()
    if not res_upper:
        _ratio, res_clean = _normalize_size(size, resolution)
        res_upper = res_clean.upper() if res_clean else "1K"

    # GPT Image 2.6：Sub2API 只有 1K 非高画质，APIMart 全档位都有。
    # 顺序为 Sub2API 2.6（满足条件时）→ APIMart 2.6 Ext → APIMart 2.6 → GPT Image 2.5 兜底。
    if model_name in GPT_IMAGE_26_MODELS:
        fallback = get_smart_route_candidates(
            "gpt-image-2.5", resolution=res_upper, size=size, variant=variant, quality=quality,
            filter_frozen=filter_frozen, now=now,
        )
        primary: list[str] = []
        if gpt_image_26_on_sub2api(res_upper, quality_clean) and settings.cliproxy_base_url and settings.cliproxy_api_key:
            primary.append(PROVIDER_SUB2API)
        if settings.ai_image_api_key:
            primary.append(PROVIDER_APIMART_26_EXT)
            primary.append(PROVIDER_APIMART)
        # 执行时这些主线路收到 2.6 一律发 2.6，只能按 2.6 冻结状态进入，
        # 不能再从按 2.5 冻结状态生成的兜底列表里加回来
        fallback = [p for p in fallback if p not in (PROVIDER_SUB2API, PROVIDER_APIMART, PROVIDER_APIMART_26_EXT)]
        active = [p for p in primary if not (filter_frozen and is_provider_frozen(p, model=model_name, now=now))]
        if not active and not fallback:
            # 全部冻结时与通用规则一致：不过滤，避免完全不可用
            active = primary
        return active + fallback

    # Nano Banana 3：APIMart Ext（nano-banana-3-ext）第一顺位 → APIMart 官方线路（gemini-nano-banana-3）；
    # Wokey 暂停使用（需要恢复时加回 PROVIDER_WOKEY）。
    # 失败或熔断时静默回退到 APIMart Ext（gemini-nano-banana-2.1-ext）。
    if model_name in NANO_BANANA_3_MODELS:
        fallback_size, fallback_res = _fallback_nano_banana_21_params(size, res_upper)
        fallback = get_smart_route_candidates(
            "nano-banana-2.1", resolution=fallback_res, size=fallback_size, variant=variant, quality=quality,
            filter_frozen=filter_frozen, now=now,
        )
        primary_nb3: list[str] = []
        if settings.ai_image_api_key:
            primary_nb3.append(PROVIDER_APIMART_NB3_EXT)
            primary_nb3.append(PROVIDER_APIMART)
        # PROVIDER_APIMART_NB3_EXT / PROVIDER_APIMART 在执行层走 Nano Banana 3，只能按 nano-banana-3 冻结状态进入；
        # 兜底列表仅保留非主线路（即 APIMart Ext -> gemini-nano-banana-2.1-ext），并跳过暂停的 Wokey。
        fallback = [p for p in fallback if p not in (PROVIDER_APIMART_NB3_EXT, PROVIDER_APIMART, PROVIDER_WOKEY)]
        active_nb3 = [p for p in primary_nb3 if not (filter_frozen and is_provider_frozen(p, model=model_name, now=now))]
        if not active_nb3 and not fallback:
            active_nb3 = primary_nb3
        return active_nb3 + fallback

    # 1. 根据模型与画质分辨率选择匹配规则（环境 JSON 显式规则优先）
    if custom_rules and model_name in custom_rules:
        preferred_order = custom_rules[model_name]
    elif model_name == "gpt-image-2.5" or model_name in _APIMART_GPT_IMAGE_25_MODELS:
        effective_variant = "sunburst" if (variant_name == "sunburst" or model_name == "gpt-image-2.5-sunburst") else "flare"
        if res_upper == "1K" and quality_clean in {"low", "medium"}:
            preferred_order = [PROVIDER_SUB2API, PROVIDER_APIMART]
        elif quality_clean not in ("", "auto"):
            # Ext 不接受 quality；用户明确选择画质时先尝试不带 quality 的 Ext，
            # 失败后再由普通 APIMart 发送完整 quality 参数。
            preferred_order = [PROVIDER_APIMART]
        elif res_upper == "1K":
            if effective_variant == "flare":
                preferred_order = [PROVIDER_SUB2API, PROVIDER_TUZI, PROVIDER_APIMART]
            else:
                preferred_order = [PROVIDER_SUB2API, PROVIDER_APIMART]
        else:
            preferred_order = [PROVIDER_APIMART]
    elif model_name == "gpt-image-2":
        if res_upper in ("2K", "4K"):
            preferred_order = [PROVIDER_APIMART]
        else:  # 1K 或 auto 默认为 1K
            preferred_order = [PROVIDER_SUB2API, PROVIDER_APIMART]
    elif model_name == _APIMART_NANO_BANANA_21_MODEL:
        preferred_order = [PROVIDER_APIMART_EXT, PROVIDER_APIMART]
    elif model_name in _SEEDREAM_5_MODELS:
        preferred_order = [PROVIDER_APIMART]
    elif "banana" in model_name or "gemini" in model_name:
        # Adobe2API 暂停使用；需要恢复时加回 PROVIDER_ADOBE2API。
        preferred_order = [PROVIDER_APIMART, PROVIDER_KIE]
    else:
        preferred_order = (custom_rules and custom_rules.get("default")) or DEFAULT_MODEL_ROUTING_RULES["default"]

    candidates: list[str] = []

    # APIMart Ext 使用独立的 version 参数，不支持旧版 quality 参数。
    # 它只作为普通 APIMart 之前的内部优先尝试；若失败，后续普通 APIMart
    # 会收到完整的原始 quality 参数。
    if model_name == "gpt-image-2.5" or model_name in _APIMART_GPT_IMAGE_25_MODELS:
        preferred_order = [
            PROVIDER_APIMART_EXT if provider == PROVIDER_APIMART else provider
            for provider in preferred_order
        ]
        if PROVIDER_APIMART_EXT in preferred_order:
            preferred_order.insert(preferred_order.index(PROVIDER_APIMART_EXT) + 1, PROVIDER_APIMART)

    # 2. 能力表 & 静态 Key 双重过滤
    for provider in preferred_order:
        # 校验 2.1: 线路是否支持该模型
        supported = PROVIDER_MODEL_CAPABILITIES.get(provider)
        # Adobe 仅支持其兼容的 gpt-image-2；Sub2API/Tuzi/APIMart 均已支持 2.5
        provider_model = "gpt-image-2" if model_name == "gpt-image-2.5" and provider == PROVIDER_ADOBE2API else model_name
        if supported is not None and provider_model not in supported:
            logger.debug("[smart-routing] Provider %s skipped for model %s (provider model %s not supported)", provider, model_name, provider_model)
            continue

        # 校验 2.2: 线路是否有配置 Key
        if provider == PROVIDER_SUB2API:
            if settings.cliproxy_base_url and settings.cliproxy_api_key:
                candidates.append(provider)
        elif provider == PROVIDER_TUZI:
            if settings.tuzi_base_url and settings.tuzi_api_key:
                candidates.append(provider)
        elif provider == PROVIDER_ADOBE2API:
            if settings.adobe2api_base_url and settings.adobe2api_api_key:
                candidates.append(provider)
        elif provider in APIMART_ASYNC_PROVIDERS:
            if settings.ai_image_api_key:
                candidates.append(provider)
        elif provider == PROVIDER_KIE:
            if settings.kie_base_url and settings.kie_api_key:
                candidates.append(provider)
        elif provider == PROVIDER_WOKEY:
            if settings.wokey_base_url and settings.wokey_api_key:
                candidates.append(provider)

    # 3. 动态过滤处于 30 分钟冻结期（连续失败 >= 2 次）的线路
    if filter_frozen and candidates:
        active_candidates = [p for p in candidates if not is_provider_frozen(p, model=model_name, now=now)]
        if active_candidates:
            return active_candidates
        logger.warning(
            "[smart-routing] All candidate providers %s for model=%s are frozen; "
            "falling back to all candidates to prevent total outage",
            candidates, model_name,
        )

    return candidates


# 智能路由：候选线路完整轮询轮数。1→2→3 后再 1→2→3，都失败才抛错。
SMART_ROUTE_ROUNDS = 2
SMART_ROUTE_ATTEMPT_SECONDS = 120
SMART_ROUTE_HIGH_RES_ATTEMPT_SECONDS = 300


async def _bounded_route_attempt(call, *, size: str = "", resolution: str = ""):
    raw_res = str(resolution or "").strip().upper()
    clean_size = str(size or "").strip().replace("×", "x").replace("X", "x").lower()
    if raw_res in {"1K", "2K", "4K", "8K"}:
        normalized_resolution = raw_res
    elif clean_size in _WOKEY_NANO_BANANA_3_PIXEL_META:
        normalized_resolution = _WOKEY_NANO_BANANA_3_PIXEL_META[clean_size][1]
    else:
        _, normalized_resolution = _normalize_size(size, resolution)
    timeout = (SMART_ROUTE_HIGH_RES_ATTEMPT_SECONDS
               if normalized_resolution in {"2K", "4K", "8K"} else SMART_ROUTE_ATTEMPT_SECONDS)
    try:
        return await asyncio.wait_for(call, timeout=timeout)
    except (TimeoutError, httpx.ReadTimeout, httpx.WriteTimeout) as exc:
        # An abandoned request may still be billed upstream; never resume it.
        raise UpstreamTaskFailed(
            f"线路等待超时（上限 {timeout} 秒），已放弃本次请求并切换线路"
        ) from exc


def public_generation_error(exc: BaseException | str | None = None) -> str:
    """Only expose an evidenced cause and a useful next step, keeping diagnostics in logs."""
    from .usage_quota import QuotaExceededError
    if isinstance(exc, QuotaExceededError):
        return exc.message
    if isinstance(exc, AmbiguousUpstreamError):
        return "暂时无法确认任务是否已提交，请先查看任务记录，避免重复提交。"
    if isinstance(exc, FinalImageDownloadError):
        return "图片已生成，暂时无法取回结果，请稍后查看任务记录。"
    if isinstance(exc, SafetyReviewError) or is_safety_review_error(exc):
        return "提示词或参考图未通过内容审核，请调整内容后再试。"
    causes = getattr(exc, "provider_errors", ())
    if causes:
        messages = {public_generation_error(cause) for cause in causes}
        if len(messages) == 1:
            return messages.pop()
        return "图片未能生成，图片服务暂未提供一致的失败原因，请稍后再试。"
    raw = str(exc or "")
    if re.search(r"无权限或余额|余额或权限", raw):
        return "图片服务暂不可用，请联系管理员检查服务权限和额度。"
    if re.search(r"余额不足|额度不足|配额.*(?:用尽|不足)|insufficient|quota|\b402\b", raw, re.I):
        return "图片服务额度不足，请联系管理员处理后再试。"
    if re.search(r"API.?KEY|密钥|未配置|服务配置|unauthorized|invalid.*token|\b401\b", raw, re.I):
        return "图片服务暂不可用，请联系管理员检查服务配置。"
    if re.search(r"过于频繁|rate.?limit|too many requests|\b429\b", raw, re.I):
        return "当前使用人数较多，请稍后再试。"
    if re.search(r"参考图过大|payload too large|\b413\b", raw, re.I):
        return "参考图过大，请减小图片后再试。"
    if re.search(r"invalid.*(size|resolution|aspect)|不支持.*(尺寸|分辨率|比例)", raw, re.I):
        return "所选尺寸或分辨率不受支持，请调整图片参数后再试。"
    return "图片未能生成，图片服务暂未提供具体原因，请稍后再试。"


async def smart_generate_image_async(
    model: str,
    prompt: str,
    images: list[tuple[bytes, str]] | None = None,
    size: str = "1024x1024",
    resolution: str = "",
    user_id: str = "anonymous",
    variant: str = "flare",
    quality: str = "",
    on_progress: Callable[[int, str], Any] | None = None,
    on_attempt: Callable[[str], Any] | None = None,
    on_accepted: Callable[[str, str], Any] | None = None,
    output_format: str = "",
    routing_job_id: str = "",
) -> dict:
    """智能路由生图：按模型与配置选路，暂态错误自动 Failover 并循环两轮。

    用户无感：线路 1 失败 → 线路 2 → 线路 3（如有）→ 再回到线路 1…共两轮；
    全部失败才把错误抛给用户。

    前端只有两个失败出口：明确的上游安全审核拦截，或全部线路完成两轮后仍失败。
    每条线路 1K 最多等待 120 秒，2K / 4K 最多等待 300 秒；超时后放弃并切换。
    """
    gif_output = output_format == "gif" and _normalize_model_name(model).lower() in GPT_IMAGE_26_MODELS and not images
    if gif_output:
        # GIF 只走 APIMart 2.6 Ext / 普通 2.6，不降级到不支持动图的线路。
        candidates = [PROVIDER_APIMART_26_EXT, PROVIDER_APIMART] if settings.ai_image_api_key else []
    else:
        candidates = get_smart_route_candidates(
            model,
            resolution=resolution,
            size=size,
            variant=variant,
            quality=quality,
        )
    # 若用户已达每日付费限额，智能路由只允许走免费 Sub2API，严禁 Failover 到付费线路
    # 排除当前已入库的 routing_job_id，防止本条刚落库的 processing 任务把自己算成超额在途
    from .usage_quota import QuotaExceededError, SUB2API_IMAGE_HINT, check_user_quota, is_user_quota_exceeded
    exclude_jid = routing_job_id or None
    if is_user_quota_exceeded(user_id, exclude_job_id=exclude_jid):
        candidates = [p for p in candidates if p == PROVIDER_SUB2API]
        if not candidates:
            check_user_quota(
                user_id,
                action="AI 生图",
                exclude_job_id=exclude_jid,
                allow_free_route=False,
                free_route_hint=SUB2API_IMAGE_HINT,
            )
    logger.info("[smart-routing] Candidate providers for model=%s variant=%s res=%s size=%s quality=%s: %s",
                model, variant, resolution, size, quality, candidates)
    if not candidates:
        raise AllProvidersFailedError(public_generation_error())

    # 展开为两轮轮询序列： [a,b,c] → [a,b,c,a,b,c]
    schedule: list[tuple[int, str]] = [
        (round_idx + 1, provider)
        for round_idx in range(SMART_ROUTE_ROUNDS)
        for provider in candidates
    ]

    errors: list[str] = []
    logger.warning("[smart-routing] route_plan job=%s candidates=%s frozen=%s",
                   routing_job_id or "unknown", candidates,
                   {key: value for key, value in get_provider_freeze_status().items() if value["is_frozen"]})
    primary_provider = candidates[0]
    accepted: dict[str, str] = {}
    last_provider = primary_provider
    attempt_count = 0
    quota_blocked_paid = False

    def _make_on_accepted(provider_name: str):
        def _inner(upstream_id: str = "") -> None:
            # accepted 用 key 存在表示已接受；value 仅在有真实上游号时非空
            uid = str(upstream_id or "").strip()
            accepted[provider_name] = uid
            logger.info(
                "[smart-routing] Provider %s accepted by upstream id=%s",
                provider_name, uid or "(none)",
            )
            if on_accepted:
                on_accepted(provider_name, uid)
        return _inner

    for index, (round_no, provider) in enumerate(schedule):
        last_provider = provider
        # 同一线路若上一轮已 accepted，绝不再重试，避免重复计费
        if provider in accepted:
            logger.warning(
                "[smart-routing] Skip provider %s on round %d: already accepted upstream",
                provider, round_no,
            )
            continue

        # 故障切换（如 Sub2API 失败切 APIMart）前再次复核额度，防止并发/耗时期间额度用尽仍误切付费线路
        if provider != PROVIDER_SUB2API and is_user_quota_exceeded(user_id, exclude_job_id=exclude_jid):
            logger.warning(
                "[smart-routing] Skip paid provider %s on round %d for user=%s: daily quota exceeded during failover",
                provider, round_no, user_id,
            )
            quota_blocked_paid = True
            continue

        provider_on_accepted = _make_on_accepted(provider)
        # 熔断按实际发送的模型记录：2.6 降级到其他线路时发的是 2.5，要与选路时查询的 2.5 冻结状态一致
        circuit_model = model
        normalized_req_model = _normalize_model_name(model).lower()
        if normalized_req_model in GPT_IMAGE_26_MODELS and provider not in (PROVIDER_SUB2API, PROVIDER_APIMART, PROVIDER_APIMART_26_EXT):
            circuit_model = "gpt-image-2.5"
        elif normalized_req_model in NANO_BANANA_3_MODELS and provider not in (PROVIDER_APIMART_NB3_EXT, PROVIDER_APIMART):
            circuit_model = "nano-banana-2.1"
        attempt_started = time.time()
        attempt_id = uuid.uuid4().hex
        logger.warning("[smart-routing] attempt_start job=%s attempt=%s provider=%s circuit=%s round=%d",
                       routing_job_id or "unknown", attempt_id, provider, _circuit_key(provider, circuit_model), round_no)
        try:
            if on_attempt:
                on_attempt(provider)
            checkpoint('route_attempt', provider=provider, round=round_no, attempt_id=attempt_id,
                       status='started', started_at=attempt_started)
            attempt_count += 1
            canonical_model = normalized_req_model
            attempt_size = size
            attempt_resolution = resolution
            if canonical_model in GPT_IMAGE_26_MODELS:
                # Sub2API、APIMart 及 2.6 Ext 保持 2.6；其他线路降级为 2.5。
                if provider == PROVIDER_SUB2API:
                    provider_model = _sub2api_model_name(model, variant)
                elif provider in (PROVIDER_APIMART, PROVIDER_APIMART_26_EXT):
                    provider_model = model
                else:
                    provider_model = "gpt-image-2.5"
            elif canonical_model in NANO_BANANA_3_MODELS:
                # APIMart NB3 Ext 与 APIMart 普通线路走 Nano Banana 3；其他候选线路（如 APIMart Ext）静默回退到 Nano Banana 2.1。
                if provider in (PROVIDER_APIMART_NB3_EXT, PROVIDER_APIMART):
                    provider_model = "nano-banana-3"
                else:
                    provider_model = "nano-banana-2.1"
                    attempt_size, attempt_resolution = _fallback_nano_banana_21_params(size, resolution)
            elif canonical_model == "gpt-image-2.5":
                if provider == PROVIDER_ADOBE2API:
                    provider_model = "gpt-image-2"
                elif provider == PROVIDER_SUB2API:
                    provider_model = _sub2api_model_name(model, variant)
                else:
                    provider_model = model
            else:
                provider_model = model
            logger.info(
                "[smart-routing] Attempting provider %s (round %d/%d, step %d/%d)",
                provider, round_no, SMART_ROUTE_ROUNDS, index + 1, len(schedule),
            )
            if provider == PROVIDER_SUB2API:
                attempt = generate_sub2api_async(
                    model=provider_model, prompt=prompt, images=images,
                    size=attempt_size, resolution=attempt_resolution, user_id=user_id,
                    variant=variant,
                    on_progress=on_progress, on_accepted=provider_on_accepted,
                )
            elif provider == PROVIDER_TUZI:
                attempt = generate_tuzi_async(
                    model=provider_model, prompt=prompt, images=images,
                    size=attempt_size, resolution=attempt_resolution, user_id=user_id,
                    on_progress=on_progress, on_accepted=provider_on_accepted,
                )
            elif provider == PROVIDER_WOKEY:
                attempt = generate_wokey_async(
                    model=provider_model, prompt=prompt, images=images,
                    size=attempt_size, resolution=attempt_resolution, user_id=user_id,
                    on_progress=on_progress, on_accepted=provider_on_accepted,
                )
            elif provider == PROVIDER_ADOBE2API:
                attempt = generate_adobe2api_async(
                    model=provider_model, prompt=prompt, images=images,
                    size=attempt_size, resolution=attempt_resolution, user_id=user_id,
                    on_progress=on_progress, on_accepted=provider_on_accepted,
                )
            elif provider == PROVIDER_KIE:
                attempt = generate_kie_async(
                    model=provider_model, prompt=prompt, images=images,
                    size=attempt_size, resolution=attempt_resolution, user_id=user_id,
                    on_progress=on_progress, on_accepted=provider_on_accepted,
                )
            else:  # APIMart / APIMart Ext
                if images:
                    attempt = generate_image_with_reference_async(
                        model=provider_model, prompt=prompt, images=images,
                        size=attempt_size, resolution=attempt_resolution, user_id=user_id,
                        variant=variant, quality=quality,
                        apimart_ext=provider in (PROVIDER_APIMART_EXT, PROVIDER_APIMART_26_EXT, PROVIDER_APIMART_NB3_EXT),
                        on_progress=on_progress, on_accepted=provider_on_accepted,
                    )
                else:
                    attempt = generate_image_async(
                        model=provider_model, prompt=prompt,
                        size=attempt_size, resolution=attempt_resolution, user_id=user_id,
                        variant=variant, quality=quality,
                        apimart_ext=provider in (PROVIDER_APIMART_EXT, PROVIDER_APIMART_26_EXT, PROVIDER_APIMART_NB3_EXT),
                        on_progress=on_progress, on_accepted=provider_on_accepted,
                        output_format="gif" if gif_output else "",
                    )

            result = await _bounded_route_attempt(attempt, size=attempt_size, resolution=attempt_resolution)
            record_provider_success(provider, model=circuit_model, attempt_started=attempt_started)
            logger.warning("[smart-routing] attempt_success job=%s attempt=%s provider=%s upstream=%s elapsed=%.2f",
                           routing_job_id or "unknown", attempt_id, provider, result.get("task_id") or accepted.get(provider) or "unknown",
                           time.time() - attempt_started)
            checkpoint('route_attempt', provider=provider, round=round_no, attempt_id=attempt_id,
                       status='succeeded', elapsed=round(time.time() - attempt_started, 3),
                       task_id=accepted.get(provider) or '')
            result["provider"] = provider
            accepted_tid = (accepted.get(provider) or "").strip()
            if accepted_tid and not result.get("task_id"):
                result["task_id"] = accepted_tid
            # 首次首选线路成功且未经历过失败：不标记切换；否则用户无感的静默切换
            if attempt_count > 1 or provider != primary_provider or round_no > 1:
                result["provider_switched"] = True
                logger.warning(
                    "[smart-routing] Successfully failovered to %s (round %d, after %d attempts; primary=%s)",
                    provider, round_no, attempt_count, primary_provider,
                )
            return result

        except Exception as exc:
            already_accepted = provider in accepted
            # Local durability failures must stop; upstream failures must not
            # bypass the two-round route schedule, even after acceptance.
            if isinstance(exc, CheckpointError):
                if already_accepted:
                    exc.provider = provider
                    exc.task_id = accepted.get(provider) or ""
                raise
            err_msg = format_generation_error(exc, stage="smart_route", provider=provider, model=model)
            logger.warning(
                "[smart-routing] Provider %s failed (round %d): %s",
                provider, round_no, err_msg,
            )
            errors.append(f"R{round_no}/{provider}: {err_msg}")
            # Persist bounded diagnostics without credentials, signed URLs or upstream bodies.
            safe_error = re.sub(r'https?://\S+', '[URL]', str(exc))
            safe_error = re.sub(r'(?i)(bearer\s+|api[_-]?key[=: ]+|token[=: ]+)\S+', r'\1[REDACTED]', safe_error)
            safe_error = re.sub(r'sk-[A-Za-z0-9_-]+', '[REDACTED]', safe_error)
            checkpoint('route_attempt', provider=provider, round=round_no, attempt_id=attempt_id,
                       status='failed', elapsed=round(time.time() - attempt_started, 3),
                       task_id=accepted.get(provider) or '', error_type=type(exc).__name__,
                       message=public_generation_error(exc), diagnostic=safe_error[:500])

            freezable = is_freezable_provider_error(exc)
            logger.warning("[smart-routing] attempt_failure job=%s attempt=%s provider=%s upstream=%s round=%d freezable=%s elapsed=%.2f error=%s",
                           routing_job_id or "unknown", attempt_id, provider, accepted.get(provider) or "unknown",
                           round_no, freezable, time.time() - attempt_started, err_msg)
            if freezable:
                record_provider_failure(provider, model=circuit_model, attempt_started=attempt_started)

            if is_safety_review_error(exc):
                logger.warning(
                    "[smart-routing] Provider %s rejected the task by safety review; stop routing",
                    provider,
                )
                safety_error = SafetyReviewError(public_generation_error(exc))
                safety_error.provider = provider  # type: ignore[attr-defined]
                safety_error.task_id = str(accepted.get(provider) or "")  # type: ignore[attr-defined]
                raise safety_error from exc

            logger.warning("[smart-routing] Abandon provider=%s task_id=%s round=%s error=%s",
                           provider, accepted.get(provider) or "(unknown)", round_no, exc)
            accepted.pop(provider, None)
            if on_attempt and already_accepted:
                on_attempt(provider)  # Clear the abandoned task ID in persistence and the worker.
            else:
                checkpoint("preparing", provider=provider)

            logger.info(
                "[smart-routing] Provider %s failed%s; continue schedule (%d/%d)",
                provider,
                " after acceptance" if already_accepted else " before acceptance",
                index + 1,
                len(schedule),
            )
            continue

    if quota_blocked_paid:
        check_user_quota(
            user_id,
            action="AI 生图",
            exclude_job_id=exclude_jid,
            allow_free_route=False,
            free_route_hint="当前免费通道暂不可用，且今日付费额度已用尽",
        )
    final = AllProvidersFailedError(public_generation_error())
    final.provider = last_provider  # type: ignore[attr-defined]
    final.task_id = next((task_id for task_id in reversed(tuple(accepted.values())) if task_id), "")  # type: ignore[attr-defined]
    final.provider_errors = tuple(errors)  # type: ignore[attr-defined]
    final.args = (public_generation_error(final),)
    raise final


def compress_image_to_data_url(image_bytes: bytes, max_long_side: int = 1024) -> str:
    """把任意图片压成长边 ≤ max_long_side 的 webp data_url，供多模态 LLM 消费。

    alpha 通道合成白底，避免 webp 黑底；只缩小不放大。不拒绝大图。
    """
    src = io.BytesIO(image_bytes)
    with Image.open(src) as img:
        img = img.convert("RGBA")
        rgb = Image.new("RGB", img.size, (255, 255, 255))
        rgb.paste(img, mask=img.getchannel("A"))
        if max(rgb.size) > max_long_side:
            rgb.thumbnail((max_long_side, max_long_side), Image.LANCZOS)
        out = io.BytesIO()
        rgb.save(out, format="WEBP", quality=82, method=4)
        encoded = base64.b64encode(out.getvalue()).decode("ascii")
        return f"data:image/webp;base64,{encoded}"
