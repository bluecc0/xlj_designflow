"""Hard Fact Gates for Agent v3 — objective constraints only, ZERO Chinese intent regexes.

Covers:
1. Model capability matrix (supported ratios, resolutions, max refs, GIF, variants, alias normalization)
2. User default & forbidden model resolution (memory > profile > platform default)
3. Daily cost quota & free-route check
4. Action-level idempotency ledger
5. Skill authorization (structured memory opt-out check, no regex guesswork on user chat)
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from typing import Any

from .. import user_profile
from ..agent2 import memory
from ..agent2.image_constraints import memory_model_preferences
from ..ai_image import can_route_image_via_sub2api, wants_gif_output
from ..usage_quota import QuotaExceededError, SUB2API_IMAGE_HINT, check_user_quota
from . import store

DEFAULT_IMAGE_MODEL = "gpt-image-2.6"
SEEDREAM_MODEL = "seedream-5-5"
GPT_IMAGE_26_MODELS = {"gpt-image-2.6"}
MAX_REFERENCES_PER_IMAGE = 9
MAX_IMAGES_PER_CALL = 12


@dataclass(frozen=True)
class ModelCapability:
    model: str
    display_name: str
    aspect_ratios: frozenset[str]
    resolutions: frozenset[str]
    max_refs: int = MAX_REFERENCES_PER_IMAGE
    supports_gif: bool = False
    supports_variant: bool = False


_STANDARD_RATIOS = frozenset({"auto", "1:1", "3:4", "4:3", "2:3", "3:2", "9:16", "16:9", "4:5", "5:4"})
_SEEDREAM_RATIOS = _STANDARD_RATIOS | frozenset({"2:1", "1:2", "21:9"})

MODEL_CAPABILITIES: dict[str, ModelCapability] = {
    "gpt-image-2.6": ModelCapability(
        model="gpt-image-2.6",
        display_name="GPT Image 2.6",
        aspect_ratios=_STANDARD_RATIOS,
        resolutions=frozenset({"1K", "2K", "4K"}),
        supports_gif=True,
        supports_variant=True,
    ),
    "gpt-image-2.5": ModelCapability(
        model="gpt-image-2.5",
        display_name="GPT Image 2.5",
        aspect_ratios=_STANDARD_RATIOS,
        resolutions=frozenset({"1K", "2K", "4K"}),
        supports_variant=True,
    ),
    "gpt-image-2": ModelCapability(
        model="gpt-image-2",
        display_name="GPT Image 2",
        aspect_ratios=_STANDARD_RATIOS,
        resolutions=frozenset({"1K", "2K", "4K"}),
    ),
    "nano-banana-pro": ModelCapability(
        model="nano-banana-pro",
        display_name="Nano Banana Pro",
        aspect_ratios=_STANDARD_RATIOS,
        resolutions=frozenset({"1K", "2K", "4K"}),
    ),
    "nano-banana-3": ModelCapability(
        model="nano-banana-3",
        display_name="Nano Banana 3",
        aspect_ratios=_STANDARD_RATIOS,
        resolutions=frozenset({"1K", "2K", "4K", "8K"}),
    ),
    "nano-banana-2.1": ModelCapability(
        model="nano-banana-2.1",
        display_name="Nano Banana 2.1",
        aspect_ratios=_STANDARD_RATIOS,
        resolutions=frozenset({"1K", "2K", "4K"}),
    ),
    "seedream-5-5": ModelCapability(
        model="seedream-5-5",
        display_name="Seedream 5.5",
        aspect_ratios=_SEEDREAM_RATIOS,
        resolutions=frozenset({"1K", "1.5K", "2K"}),
    ),
}

IMAGE_MODELS: tuple[str, ...] = tuple(MODEL_CAPABILITIES.keys())
ALL_ASPECT_RATIOS: tuple[str, ...] = (
    "auto", "1:1", "3:4", "4:3", "2:3", "3:2", "9:16", "16:9", "4:5", "5:4", "2:1", "1:2", "21:9",
)
ALL_RESOLUTIONS: tuple[str, ...] = ("1K", "1.5K", "2K", "4K", "8K")

_MODEL_ALIASES: dict[str, str] = {
    "seedream-5": "seedream-5-5",
    "seedream5": "seedream-5-5",
    "seedream5.5": "seedream-5-5",
    "seedream-5.5": "seedream-5-5",
    "seedream": "seedream-5-5",
    "即梦": "seedream-5-5",
    "nano-banana": "nano-banana-pro",
    "nano-banana-pr": "nano-banana-pro",
    "nanobananapro": "nano-banana-pro",
    "nanobanana3": "nano-banana-3",
    "gemini-nano-banana-3": "nano-banana-3",
    "gemini-nano-banana-3-preview": "nano-banana-3",
    "google/nano-banana-3": "nano-banana-3",
    "google/gemini-nano-banana-3": "nano-banana-3",
    "香蕉3": "nano-banana-3",
    "香蕉": "nano-banana-pro",
    "香蕉pro": "nano-banana-pro",
    "gpt-image-2.0": "gpt-image-2",
    "gpt2.6": "gpt-image-2.6",
    "gpt2.5": "gpt-image-2.5",
}


def normalize_model(raw: str | None) -> str | None:
    if not raw:
        return None
    cleaned = str(raw).strip().lower().replace("_", "-").replace(" ", "-")
    if cleaned in MODEL_CAPABILITIES:
        return cleaned
    compact = cleaned.replace("-", "")
    for alias, canonical in _MODEL_ALIASES.items():
        if cleaned == alias or compact == alias.replace("-", ""):
            return canonical
    return cleaned


def resolve_user_model_policy(user_id: str) -> tuple[str | None, set[str]]:
    """Priority: memory preference > user profile default > platform default, skipping forbidden models."""
    entries = memory.list_memories(str(user_id)) if user_id else []
    mem_preferred, forbidden = memory_model_preferences(entries)
    if mem_preferred and mem_preferred in MODEL_CAPABILITIES and mem_preferred not in forbidden:
        return mem_preferred, forbidden
    prof_default = ""
    if user_id:
        try:
            prof_default = normalize_model(user_profile.load_preferences(str(user_id)).get("default_model")) or ""
        except Exception:
            prof_default = ""
    if prof_default and prof_default in MODEL_CAPABILITIES and prof_default not in forbidden:
        return prof_default, forbidden
    if DEFAULT_IMAGE_MODEL not in forbidden:
        return DEFAULT_IMAGE_MODEL, forbidden
    return None, forbidden


def validate_model_capability(
    model: str,
    *,
    aspect_ratio: str,
    resolution: str,
    ref_count: int,
) -> str | None:
    """Return a clear capability error string if unsupported, else None."""
    cap = MODEL_CAPABILITIES.get(model)
    if not cap:
        return f"不支持的模型 '{model}'。可用模型：{', '.join(IMAGE_MODELS)}。"
    if aspect_ratio not in cap.aspect_ratios:
        extra = "（2:1、1:2、21:9 仅 Seedream 5.5 支持）" if aspect_ratio in {"2:1", "1:2", "21:9"} else ""
        return (
            f"{cap.display_name} 不支持比例 {aspect_ratio}{extra}。"
            f"该模型支持比例：{', '.join(sorted(cap.aspect_ratios))}。请向用户说明并确认是否改用支持的比例或切换到 Seedream 5.5。"
        )
    res_up = resolution.upper()
    if res_up not in cap.resolutions:
        return (
            f"{cap.display_name} 不支持分辨率 {res_up}。"
            f"该模型支持分辨率：{', '.join(sorted(cap.resolutions))}。请向用户说明并确认替代方案。"
        )
    if ref_count > cap.max_refs:
        return f"{cap.display_name} 单张最多支持 {cap.max_refs} 张参考图（当前 {ref_count} 张），请精简冗余角度后再提交。"
    return None


def check_image_quota(
    user: dict[str, Any],
    *,
    items: list[dict[str, Any]],
) -> str | None:
    """Return quota error message if blocked, else None."""
    all_can_free = all(
        can_route_image_via_sub2api(
            item["model"],
            resolution=item["resolution"],
            size=item["aspect_ratio"],
            variant=item["variant"],
            gif_output=bool(not item["ref_ids"] and wants_gif_output(item["prompt"])),
        )
        for item in items
    )
    try:
        check_user_quota(
            user,
            action="AI 生图",
            allow_free_route=all_can_free,
            free_route_hint=SUB2API_IMAGE_HINT,
        )
        return None
    except QuotaExceededError as exc:
        return exc.message


def make_idempotency_key(
    session_id: str,
    turn_id: str,
    call_id: str,
    index: int,
    *,
    model: str,
    prompt: str,
    ref_ids: list[str],
    repair_of: str | None = None,
) -> str:
    payload = json.dumps(
        {
            "s": session_id,
            "t": turn_id,
            "c": call_id,
            "i": index,
            "m": model,
            "p": prompt[:200],
            "r": ref_ids,
            "rep": repair_of or "",
        },
        ensure_ascii=False,
        sort_keys=True,
    )
    return "idem_" + hashlib.sha256(payload.encode("utf-8")).hexdigest()[:24]


def claim_action_idempotency(key: str, session_id: str, user_id: str, turn_id: str) -> bool:
    return store.claim_idempotency(key, session_id, user_id, turn_id)


def user_opt_out_auto_skills(user_id: str) -> bool:
    """Check if the user has a saved memory explicitly opting out of automatic skill loading."""
    entries = memory.list_memories(str(user_id)) if user_id else []
    for entry in entries:
        text = str(entry.get("content") or "").lower()
        if ("skill" in text or "技能" in text) and any(
            kw in text for kw in ("不要", "不用", "禁止", "不默认", "不自动", "不主动", "别用", "do not", "never")
        ):
            return True
    return False
