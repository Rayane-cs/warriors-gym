"""Strict allow-list validation for Warriors Gym content updates."""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

DAY_KEYS = ("sat", "sun", "mon", "tue", "wed", "thu", "fri")
LANG_KEYS = ("en", "fr", "ar")

TOP_LEVEL_KEYS = frozenset({"hours", "plans", "registrationFee", "gymInfo"})
DAY_OBJECT_KEYS = frozenset({"key", "menClosed", "slots"})
SLOT_OBJECT_KEYS = frozenset({"type", "start", "end"})
PLAN_OBJECT_KEYS = frozenset({"id", "sessions", "standard", "student", "bestValue"})
GYM_INFO_KEYS = frozenset(
    {
        "address",
        "landmark",
        "phoneDisplay",
        "phoneHref",
        "whatsappHref",
        "mapsUrl",
        "instagramUrl",
        "facebookUrl",
        "youtubeUrl",
    }
)

TIME_RE = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$")
PLAN_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{1,24}$")
PHONE_DISPLAY_RE = re.compile(r"^\+?[0-9][0-9\s\-().]{5,29}$")
PHONE_HREF_RE = re.compile(r"^tel:\+?[0-9]{6,20}$")


class ValidationError(ValueError):
    """Raised when incoming payload violates schema rules."""


def _require_exact_keys(obj: dict[str, Any], allowed: frozenset[str], label: str) -> None:
    keys = set(obj.keys())
    extra = keys - allowed
    missing = allowed - keys
    if extra:
        raise ValidationError(f"Unexpected fields in {label}.")
    if missing:
        raise ValidationError(f"Missing required fields in {label}.")


def _require_int(value: Any, min_val: int, max_val: int, label: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValidationError(f"{label} must be an integer.")
    if value < min_val or value > max_val:
        raise ValidationError(f"{label} is out of allowed range.")
    return value


def _require_str(
    value: Any,
    max_len: int,
    label: str,
    allow_empty: bool = False,
) -> str:
    if not isinstance(value, str):
        raise ValidationError(f"{label} must be text.")
    cleaned = value.strip()
    if not allow_empty and not cleaned:
        raise ValidationError(f"{label} is required.")
    if len(cleaned) > max_len:
        raise ValidationError(f"{label} exceeds maximum length.")
    return cleaned


def _require_https_url(value: Any, label: str, allow_empty: bool = True) -> str:
    cleaned = _require_str(value, 500, label, allow_empty=allow_empty)
    if not cleaned:
        return ""
    parsed = urlparse(cleaned)
    if parsed.scheme != "https" or not parsed.netloc or "." not in parsed.netloc:
        raise ValidationError(f"{label} must be a valid https URL.")
    return cleaned


def _time_to_minutes(value: str) -> int:
    hours, minutes = value.split(":")
    return int(hours) * 60 + int(minutes)


def _validate_localized_text(
    value: Any,
    label: str,
    max_len: int = 240,
    allow_empty: bool = False,
) -> dict[str, str]:
    if not isinstance(value, dict):
        raise ValidationError(f"{label} must include en, fr, and ar text.")
    _require_exact_keys(value, frozenset(LANG_KEYS), label)
    return {
        lang: _require_str(value[lang], max_len, f"{label}.{lang}", allow_empty=allow_empty)
        for lang in LANG_KEYS
    }


def _validate_hours(hours: Any) -> list[dict[str, Any]]:
    if not isinstance(hours, list) or len(hours) != len(DAY_KEYS):
        raise ValidationError("hours must contain all 7 days.")

    result: list[dict[str, Any]] = []
    seen_days: set[str] = set()

    for idx, day in enumerate(hours):
        if not isinstance(day, dict):
            raise ValidationError(f"hours[{idx}] must be an object.")
        _require_exact_keys(day, DAY_OBJECT_KEYS, f"hours[{idx}]")

        key = day["key"]
        if key not in DAY_KEYS or key in seen_days:
            raise ValidationError("Invalid or duplicate day key.")
        seen_days.add(key)

        men_closed = day["menClosed"]
        if not isinstance(men_closed, bool):
            raise ValidationError("menClosed must be a boolean.")

        slots = day["slots"]
        if not isinstance(slots, list) or len(slots) > 6:
            raise ValidationError("Invalid slots list.")

        clean_slots: list[dict[str, str]] = []
        for s_idx, slot in enumerate(slots):
            if not isinstance(slot, dict):
                raise ValidationError(f"hours[{idx}].slots[{s_idx}] must be an object.")
            _require_exact_keys(slot, SLOT_OBJECT_KEYS, f"hours[{idx}].slots[{s_idx}]")

            slot_type = slot["type"]
            if slot_type not in ("men", "women"):
                raise ValidationError("Slot type must be men or women.")
            if men_closed and slot_type == "men":
                raise ValidationError("Men slots are not allowed when menClosed is true.")

            start = _require_str(slot["start"], 5, "start")
            end = _require_str(slot["end"], 5, "end")
            if not TIME_RE.match(start) or not TIME_RE.match(end):
                raise ValidationError("Time values must use HH:MM format.")
            if _time_to_minutes(start) >= _time_to_minutes(end):
                raise ValidationError("Slot start time must be before end time.")

            clean_slots.append({"type": slot_type, "start": start, "end": end})

        result.append({"key": key, "menClosed": men_closed, "slots": clean_slots})

    # Normalize canonical Sat → Fri order
    order = {k: i for i, k in enumerate(DAY_KEYS)}
    result.sort(key=lambda item: order[item["key"]])
    return result


def _validate_plans(plans: Any) -> list[dict[str, Any]]:
    if not isinstance(plans, list) or not (1 <= len(plans) <= 6):
        raise ValidationError("plans must contain between 1 and 6 items.")

    result: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    for idx, plan in enumerate(plans):
        if not isinstance(plan, dict):
            raise ValidationError(f"plans[{idx}] must be an object.")
        _require_exact_keys(plan, PLAN_OBJECT_KEYS, f"plans[{idx}]")

        plan_id = _require_str(plan["id"], 24, "plan.id")
        if not PLAN_ID_RE.match(plan_id) or plan_id in seen_ids:
            raise ValidationError("Invalid or duplicate plan id.")
        seen_ids.add(plan_id)

        sessions = _require_int(plan["sessions"], 1, 100, "plan.sessions")
        standard = _require_int(plan["standard"], 1, 100000, "plan.standard")
        student = _require_int(plan["student"], 1, 100000, "plan.student")
        if student > standard:
            raise ValidationError("Student price cannot exceed standard price.")

        best_value = plan["bestValue"]
        if not isinstance(best_value, bool):
            raise ValidationError("plan.bestValue must be a boolean.")

        result.append(
            {
                "id": plan_id,
                "sessions": sessions,
                "standard": standard,
                "student": student,
                "bestValue": best_value,
            }
        )

    return result


def _validate_gym_info(info: Any) -> dict[str, Any]:
    if not isinstance(info, dict):
        raise ValidationError("gymInfo must be an object.")
    _require_exact_keys(info, GYM_INFO_KEYS, "gymInfo")

    phone_display = _require_str(info["phoneDisplay"], 30, "phoneDisplay")
    if not PHONE_DISPLAY_RE.match(phone_display):
        raise ValidationError("Invalid phone number format.")

    phone_href = _require_str(info["phoneHref"], 25, "phoneHref")
    if not PHONE_HREF_RE.match(phone_href):
        raise ValidationError("Invalid tel: link format.")

    return {
        "address": _validate_localized_text(info["address"], "address", max_len=240),
        "landmark": _validate_localized_text(info["landmark"], "landmark", max_len=240),
        "phoneDisplay": phone_display,
        "phoneHref": phone_href,
        "whatsappHref": _require_https_url(info["whatsappHref"], "whatsappHref", allow_empty=True),
        "mapsUrl": _require_https_url(info["mapsUrl"], "mapsUrl", allow_empty=True),
        "instagramUrl": _require_https_url(info["instagramUrl"], "instagramUrl", allow_empty=True),
        "facebookUrl": _require_https_url(info["facebookUrl"], "facebookUrl", allow_empty=True),
        "youtubeUrl": _require_https_url(info["youtubeUrl"], "youtubeUrl", allow_empty=True),
    }


def validate_content_payload(payload: Any) -> dict[str, Any]:
    """Validate and normalize the full PUT /api/content JSON payload."""
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object.")
    _require_exact_keys(payload, TOP_LEVEL_KEYS, "payload")

    return {
        "hours": _validate_hours(payload["hours"]),
        "plans": _validate_plans(payload["plans"]),
        "registration_fee": _require_int(payload["registrationFee"], 0, 100000, "registrationFee"),
        "gym_info": _validate_gym_info(payload["gymInfo"]),
    }
