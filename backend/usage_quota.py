"""Per-user daily cost quota enforcement for paid AI requests.

Free providers (`local` and `sub2api`) do not count toward daily paid quota and remain
usable even after a user reaches their daily paid limit, provided routing is restricted
strictly to free routes without falling back to paid providers.
"""
from __future__ import annotations

import math
import time
from datetime import datetime
from typing import Any

from fastapi import HTTPException

from .config import settings
from .cost_pricing import get_usd_to_cny_rate
from .job_store import load_users_daily_cost_map

FREE_QUOTA_PROVIDERS = frozenset({"local", "sub2api"})
SUB2API_IMAGE_HINT = "可切换至常规模型（如 GPT Image 2.6 / 2.5 / 2 的 1K 标准画质）继续使用"


class QuotaExceededError(Exception):
    """Raised when a user has reached or exceeded their configured daily cost quota."""

    def __init__(self, status: dict, *, action: str = "付费请求", free_route_hint: str = "") -> None:
        self.status = status
        self.user_id = str(status.get("user_id") or "")
        self.used_cny = float(status.get("used_cny") or 0.0)
        self.limit_cny = float(status.get("limit_cny") or 0.0)
        self.remaining_cny = float(status.get("remaining_cny") or 0.0)
        self.action = action
        hint_suffix = f"；{free_route_hint}" if free_route_hint else ""
        if self.limit_cny <= 0:
            self.message = (
                f"当前账号的每日付费额度为 ¥0.00，已限制发起付费{action}{hint_suffix}，或联系管理员调整额度"
            )
        else:
            self.message = (
                f"今日付费费用已达上限（已用 ¥{self.used_cny:.2f} / 限额 ¥{self.limit_cny:.2f}），"
                f"已暂停付费{action}{hint_suffix}，或联系管理员调整额度 / 明日再试"
            )
        super().__init__(self.message)


def normalize_daily_cost_limit(value: Any) -> float | None:
    """Parse and validate a daily cost limit in CNY.

    None or empty string means unlimited (returns None).
    Non-negative finite numbers are rounded to 2 decimal places (0 means paid requests disabled).
    """
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError("每日限额必须是大于等于 0 的数字或留空（不限制）")
    if isinstance(value, str):
        clean = value.strip()
        if not clean:
            return None
        value = clean
    try:
        parsed = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError("每日限额必须是大于等于 0 的数字或留空（不限制）") from exc
    if not math.isfinite(parsed) or parsed < 0:
        raise ValueError("每日限额不能为负数或无效数字")
    if parsed > 1_000_000:
        raise ValueError("每日限额数值过大")
    return round(parsed, 2)


def get_user_daily_limit_cny(user_id: str | None) -> float | None:
    """Return configured daily CNY limit for user_id, or None if unlimited."""
    return settings.get_user_daily_cost_limit_cny(user_id)


def _format_quota_status(
    user_id: str,
    usage: dict | None,
    limit_cny: float | None,
    *,
    now: float | None = None,
) -> dict:
    ts = float(now) if now is not None else time.time()
    rate = get_usd_to_cny_rate()
    day_str = datetime.fromtimestamp(ts).strftime("%Y-%m-%d")

    base = usage or {}
    used_usd = float(base.get("used_usd") or 0.0)
    used_cny = round(used_usd * rate, 2) if usage else 0.0
    done_usd = float(base.get("done_cost_usd") or 0.0)
    done_cny = round(done_usd * rate, 2) if usage else 0.0
    image_usd = float(base.get("image_cost_usd") or 0.0)
    llm_usd = float(base.get("llm_cost_usd") or 0.0)
    inflight_usd = float(base.get("inflight_cost_usd") or 0.0)

    if limit_cny is None:
        exceeded = False
        remaining_cny = None
        usage_pct = None
    else:
        raw_used_cny = used_usd * rate
        exceeded = (limit_cny <= 0) or (raw_used_cny + 1e-9 >= limit_cny)
        remaining_cny = max(0.0, round(limit_cny - used_cny, 2))
        usage_pct = 100.0 if limit_cny <= 0 else round(min(999.9, (raw_used_cny / limit_cny) * 100.0), 1)

    return {
        "user_id": user_id,
        "date": str(base.get("date") or day_str),
        "usd_to_cny": rate,
        "used_usd": round(used_usd, 6),
        "used_cny": used_cny,
        "done_cost_usd": round(done_usd, 6),
        "done_cost_cny": done_cny,
        "image_cost_usd": round(image_usd, 6),
        "image_cost_cny": round(image_usd * rate, 2),
        "llm_cost_usd": round(llm_usd, 6),
        "llm_cost_cny": round(llm_usd * rate, 2),
        "inflight_cost_usd": round(inflight_usd, 6),
        "inflight_cost_cny": round(inflight_usd * rate, 2),
        "image_calls": int(base.get("image_calls") or 0),
        "llm_calls": int(base.get("llm_calls") or 0),
        "inflight_calls": int(base.get("inflight_calls") or 0),
        "limit_cny": limit_cny,
        "remaining_cny": remaining_cny,
        "exceeded": exceeded,
        "usage_pct": usage_pct,
        "force_free_route": False,
        "has_free_route": bool(settings.cliproxy_base_url and settings.cliproxy_api_key),
    }


def get_user_daily_quota_status(
    user_id: str,
    *,
    include_inflight: bool = True,
    exclude_job_id: str | None = None,
    now: float | None = None,
) -> dict:
    """Return today's paid usage and quota status for a single user."""
    uid = str(user_id or "").strip()
    limit_cny = get_user_daily_limit_cny(uid)
    usage_map = (
        load_users_daily_cost_map(
            user_id=uid,
            include_inflight=include_inflight,
            exclude_job_id=exclude_job_id,
            now=now,
        )
        if uid
        else {}
    )
    return _format_quota_status(uid, usage_map.get(uid), limit_cny, now=now)


def get_all_users_daily_quota_map(
    *,
    include_inflight: bool = True,
    now: float | None = None,
) -> dict[str, dict]:
    """Return today's paid usage and quota status for all configured users in one DB query."""
    usage_map = load_users_daily_cost_map(include_inflight=include_inflight, now=now)
    result: dict[str, dict] = {}
    for u in settings.allowed_login_users:
        uid = str(u.get("id") or "").strip()
        if not uid:
            continue
        limit_cny = get_user_daily_limit_cny(uid)
        result[uid] = _format_quota_status(uid, usage_map.get(uid), limit_cny, now=now)
    return result


def _extract_user_id(user: dict | str | None) -> str:
    if isinstance(user, str):
        return user.strip()
    if isinstance(user, dict):
        return str(user.get("id") or "").strip()
    return ""


def is_user_quota_exceeded(
    user: dict | str | None,
    *,
    include_inflight: bool = True,
    exclude_job_id: str | None = None,
    now: float | None = None,
) -> bool:
    """Fast check returning True iff user has a daily limit and has reached/exceeded it."""
    uid = _extract_user_id(user)
    if not uid:
        return False
    limit_cny = get_user_daily_limit_cny(uid)
    if limit_cny is None:
        return False
    if limit_cny <= 0:
        return True
    status = get_user_daily_quota_status(
        uid,
        include_inflight=include_inflight,
        exclude_job_id=exclude_job_id,
        now=now,
    )
    return bool(status["exceeded"])


def check_user_quota(
    user: dict | str | None,
    *,
    action: str = "付费请求",
    include_inflight: bool = True,
    exclude_job_id: str | None = None,
    allow_free_route: bool = False,
    free_route_hint: str = "",
    now: float | None = None,
) -> dict:
    """Check a user's daily cost quota; raise QuotaExceededError if exceeded and no free route is allowed.

    When `allow_free_route=True` and the user is over quota, returns status with
    `force_free_route=True` so callers restrict execution strictly to free routes (e.g. sub2api).
    """
    uid = _extract_user_id(user)
    if not uid:
        return _format_quota_status("", None, None, now=now)
    limit_cny = get_user_daily_limit_cny(uid)
    if limit_cny is None:
        return _format_quota_status(uid, None, None, now=now)
    status = get_user_daily_quota_status(
        uid,
        include_inflight=include_inflight,
        exclude_job_id=exclude_job_id,
        now=now,
    )
    if status["exceeded"]:
        if allow_free_route:
            status["force_free_route"] = True
            return status
        raise QuotaExceededError(status, action=action, free_route_hint=free_route_hint)
    return status


def enforce_user_quota_http(
    user: dict | str | None,
    *,
    action: str = "付费请求",
    include_inflight: bool = True,
    exclude_job_id: str | None = None,
    allow_free_route: bool = False,
    free_route_hint: str = "",
) -> dict:
    """Enforce daily quota for HTTP routes; raises HTTP 429 on quota exceeded."""
    try:
        return check_user_quota(
            user,
            action=action,
            include_inflight=include_inflight,
            exclude_job_id=exclude_job_id,
            allow_free_route=allow_free_route,
            free_route_hint=free_route_hint,
        )
    except QuotaExceededError as exc:
        raise HTTPException(status_code=429, detail=exc.message) from exc
