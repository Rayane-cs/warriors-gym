"""Strict allow-list validation for Warriors Gym content updates."""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

DAY_KEYS = ("sat", "sun", "mon", "tue", "wed", "thu", "fri")
LANG_KEYS = ("en", "fr", "ar")
SLOT_TYPES = ("men", "women")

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
CONTROL_CHAR_RE = re.compile(r"[\x00-\x1f\x7f]")


class ValidationError(ValueError):
    """Raised when incoming payload violates schema rules (collects all field errors)."""

    def __init__(
        self,
        message: str = "Validation failed.",
        fields: list[dict[str, str]] | None = None,
        status_code: int = 422,
    ) -> None:
        super().__init__(message)
        self.fields = fields or [{"field": "payload", "message": message}]
        self.status_code = status_code


def _add_error(errors: list[dict[str, str]], field: str, message: str) -> None:
    errors.append({"field": field, "message": message})


def _check_exact_keys(
    obj: dict[str, Any],
    allowed: frozenset[str],
    label: str,
    errors: list[dict[str, str]],
) -> None:
    keys = set(obj.keys())
    extra = sorted(keys - allowed)
    missing = sorted(allowed - keys)
    if extra:
        _add_error(errors, label, f"Unexpected field(s): {', '.join(extra)}.")
    if missing:
        _add_error(errors, label, f"Missing required field(s): {', '.join(missing)}.")


def _check_int(
    value: Any,
    min_val: int,
    max_val: int,
    field: str,
    errors: list[dict[str, str]],
) -> int | None:
    if isinstance(value, bool) or not isinstance(value, int):
        _add_error(errors, field, "Must be an integer.")
        return None
    if value < min_val or value > max_val:
        _add_error(errors, field, f"Must be between {min_val} and {max_val}.")
        return None
    return value


def _check_str(
    value: Any,
    max_len: int,
    field: str,
    errors: list[dict[str, str]],
    allow_empty: bool = False,
) -> str | None:
    if not isinstance(value, str):
        _add_error(errors, field, "Must be text.")
        return None
    if CONTROL_CHAR_RE.search(value):
        _add_error(errors, field, "Must not contain control characters.")
        return None
    cleaned = value.strip()
    if not allow_empty and not cleaned:
        _add_error(errors, field, "This field is required.")
        return None
    if len(cleaned) > max_len:
        _add_error(errors, field, f"Must be at most {max_len} characters.")
        return None
    return cleaned


def _check_https_url(
    value: Any,
    field: str,
    errors: list[dict[str, str]],
    allow_empty: bool = True,
) -> str | None:
    cleaned = _check_str(value, 500, field, errors, allow_empty=allow_empty)
    if cleaned is None:
        return None
    if not cleaned:
        return ""
    parsed = urlparse(cleaned)
    if parsed.scheme != "https" or not parsed.netloc or "." not in parsed.netloc:
        _add_error(errors, field, "Must be a valid https:// URL.")
        return None
    return cleaned


def _time_to_minutes(value: str) -> int:
    hours, minutes = value.split(":")
    return int(hours) * 60 + int(minutes)


def _validate_localized_text(
    value: Any,
    field: str,
    errors: list[dict[str, str]],
    max_len: int = 240,
    allow_empty: bool = False,
) -> dict[str, str] | None:
    if not isinstance(value, dict):
        _add_error(errors, field, "Must include en, fr, and ar text.")
        return None
    _check_exact_keys(value, frozenset(LANG_KEYS), field, errors)
    out: dict[str, str] = {}
    for lang in LANG_KEYS:
        if lang in value:
            cleaned = _check_str(value[lang], max_len, f"{field}.{lang}", errors, allow_empty=allow_empty)
            if cleaned is not None:
                out[lang] = cleaned
    return out if len(out) == len(LANG_KEYS) else None


def _validate_hours(hours: Any, errors: list[dict[str, str]]) -> list[dict[str, Any]]:
    if not isinstance(hours, list):
        _add_error(errors, "hours", "Must be a list of 7 days.")
        return []
    if len(hours) != len(DAY_KEYS):
        _add_error(errors, "hours", "Must contain all 7 days (sat to fri).")

    result: list[dict[str, Any]] = []
    seen_days: set[str] = set()

    for idx, day in enumerate(hours):
        d_field = f"hours[{idx}]"
        if not isinstance(day, dict):
            _add_error(errors, d_field, "Must be an object.")
            continue
        _check_exact_keys(day, DAY_OBJECT_KEYS, d_field, errors)

        key = day.get("key")
        if not isinstance(key, str) or key not in DAY_KEYS:
            _add_error(errors, f"{d_field}.key", f"Must be one of: {', '.join(DAY_KEYS)}.")
            key_label = d_field
        elif key in seen_days:
            _add_error(errors, f"{d_field}.key", f"Duplicate day key '{key}'.")
            key_label = key
        else:
            seen_days.add(key)
            key_label = key

        men_closed = day.get("menClosed")
        if not isinstance(men_closed, bool):
            _add_error(errors, f"{d_field}.menClosed", "Must be a boolean.")
            men_closed = False

        slots = day.get("slots")
        if not isinstance(slots, list):
            _add_error(errors, f"{d_field}.slots", "Must be a list.")
            continue
        if len(slots) > 6:
            _add_error(errors, f"{d_field}.slots", "Maximum of 6 time slots per day.")

        clean_slots: list[dict[str, Any]] = []
        for s_idx, slot in enumerate(slots):
            s_field = f"{d_field}.slots[{s_idx}]"
            if not isinstance(slot, dict):
                _add_error(errors, s_field, "Must be an object.")
                continue
            _check_exact_keys(slot, SLOT_OBJECT_KEYS, s_field, errors)

            slot_type = slot.get("type")
            if slot_type not in SLOT_TYPES:
                _add_error(errors, f"{s_field}.type", "Must be 'men' or 'women'.")
                slot_type = None
            elif men_closed and slot_type == "men":
                _add_error(errors, f"{s_field}.type", "Men slots are not allowed when menClosed is true.")

            start = _check_str(slot.get("start"), 5, f"{s_field}.start", errors)
            end = _check_str(slot.get("end"), 5, f"{s_field}.end", errors)

            valid_start = bool(start and TIME_RE.match(start))
            valid_end = bool(end and TIME_RE.match(end))
            if start is not None and not valid_start:
                _add_error(errors, f"{s_field}.start", "Must use HH:MM format (00:00–24:00).")
            if end is not None and not valid_end:
                _add_error(errors, f"{s_field}.end", "Must use HH:MM format (00:00–24:00).")

            if valid_start and valid_end and start is not None and end is not None:
                if _time_to_minutes(start) >= _time_to_minutes(end):
                    _add_error(errors, s_field, f"Start time ({start}) must be before end time ({end}).")
                elif slot_type is not None:
                    clean_slots.append({"type": slot_type, "start": start, "end": end, "_field": s_field})

        # Check for overlapping time slots within the same day (adjacent slots allowed: strict '<')
        ordered_slots = sorted(
            clean_slots,
            key=lambda s: (_time_to_minutes(s["start"]), _time_to_minutes(s["end"])),
        )
        for prev_slot, next_slot in zip(ordered_slots, ordered_slots[1:]):
            if _time_to_minutes(next_slot["start"]) < _time_to_minutes(prev_slot["end"]):
                _add_error(
                    errors,
                    next_slot["_field"],
                    f"Overlapping time slots on {key_label}: "
                    f"{prev_slot['type']} ({prev_slot['start']}–{prev_slot['end']}) overlaps with "
                    f"{next_slot['type']} ({next_slot['start']}–{next_slot['end']}).",
                )

        if key in DAY_KEYS:
            result.append(
                {
                    "key": key,
                    "menClosed": men_closed,
                    "slots": [{"type": s["type"], "start": s["start"], "end": s["end"]} for s in clean_slots],
                }
            )

    order = {k: i for i, k in enumerate(DAY_KEYS)}
    result.sort(key=lambda item: order[item["key"]])
    return result


def _validate_plans(plans: Any, errors: list[dict[str, str]]) -> list[dict[str, Any]]:
    if not isinstance(plans, list):
        _add_error(errors, "plans", "Must be a list of 1 to 6 plans.")
        return []
    if not (1 <= len(plans) <= 6):
        _add_error(errors, "plans", "Must contain between 1 and 6 items.")

    result: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    for idx, plan in enumerate(plans):
        p_field = f"plans[{idx}]"
        if not isinstance(plan, dict):
            _add_error(errors, p_field, "Must be an object.")
            continue
        _check_exact_keys(plan, PLAN_OBJECT_KEYS, p_field, errors)

        plan_id = _check_str(plan.get("id"), 24, f"{p_field}.id", errors)
        if plan_id is not None:
            if not PLAN_ID_RE.match(plan_id):
                _add_error(errors, f"{p_field}.id", "Must contain only letters, numbers, '-' or '_'.")
            elif plan_id in seen_ids:
                _add_error(errors, f"{p_field}.id", f"Duplicate plan id '{plan_id}'.")
            else:
                seen_ids.add(plan_id)

        sessions = _check_int(plan.get("sessions"), 1, 100, f"{p_field}.sessions", errors)
        standard = _check_int(plan.get("standard"), 1, 100000, f"{p_field}.standard", errors)
        student = _check_int(plan.get("student"), 1, 100000, f"{p_field}.student", errors)
        if standard is not None and student is not None and student > standard:
            _add_error(errors, f"{p_field}.student", "Student price cannot exceed standard price.")

        best_value = plan.get("bestValue")
        if not isinstance(best_value, bool):
            _add_error(errors, f"{p_field}.bestValue", "Must be a boolean.")

        if (
            plan_id is not None
            and sessions is not None
            and standard is not None
            and student is not None
            and isinstance(best_value, bool)
        ):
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


def _validate_gym_info(info: Any, errors: list[dict[str, str]]) -> dict[str, Any]:
    if not isinstance(info, dict):
        _add_error(errors, "gymInfo", "Must be an object.")
        return {}
    _check_exact_keys(info, GYM_INFO_KEYS, "gymInfo", errors)

    phone_display = _check_str(info.get("phoneDisplay"), 30, "gymInfo.phoneDisplay", errors)
    if phone_display is not None and not PHONE_DISPLAY_RE.match(phone_display):
        _add_error(errors, "gymInfo.phoneDisplay", "Invalid phone number format.")

    phone_href = _check_str(info.get("phoneHref"), 25, "gymInfo.phoneHref", errors)
    if phone_href is not None and not PHONE_HREF_RE.match(phone_href):
        _add_error(errors, "gymInfo.phoneHref", "Invalid tel: link format.")

    address = _validate_localized_text(info.get("address"), "gymInfo.address", errors, max_len=240)
    landmark = _validate_localized_text(info.get("landmark"), "gymInfo.landmark", errors, max_len=240)

    whatsapp = _check_https_url(info.get("whatsappHref"), "gymInfo.whatsappHref", errors, allow_empty=True)
    maps = _check_https_url(info.get("mapsUrl"), "gymInfo.mapsUrl", errors, allow_empty=True)
    instagram = _check_https_url(info.get("instagramUrl"), "gymInfo.instagramUrl", errors, allow_empty=True)
    facebook = _check_https_url(info.get("facebookUrl"), "gymInfo.facebookUrl", errors, allow_empty=True)
    youtube = _check_https_url(info.get("youtubeUrl"), "gymInfo.youtubeUrl", errors, allow_empty=True)

    return {
        "address": address or {},
        "landmark": landmark or {},
        "phoneDisplay": phone_display or "",
        "phoneHref": phone_href or "",
        "whatsappHref": whatsapp or "",
        "mapsUrl": maps or "",
        "instagramUrl": instagram or "",
        "facebookUrl": facebook or "",
        "youtubeUrl": youtube or "",
    }


def validate_content_payload(payload: Any) -> dict[str, Any]:
    """Validate and normalize the full PUT /api/content JSON payload.

    Collects all failing fields into a single HTTP 422 ValidationError.
    """
    errors: list[dict[str, str]] = []
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object.", status_code=400)

    _check_exact_keys(payload, TOP_LEVEL_KEYS, "payload", errors)

    hours = _validate_hours(payload.get("hours"), errors) if "hours" in payload else []
    plans = _validate_plans(payload.get("plans"), errors) if "plans" in payload else []
    reg_fee = (
        _check_int(payload.get("registrationFee"), 0, 100000, "registrationFee", errors)
        if "registrationFee" in payload
        else None
    )
    gym_info = _validate_gym_info(payload.get("gymInfo"), errors) if "gymInfo" in payload else {}

    if errors:
        raise ValidationError("Validation failed.", fields=errors, status_code=422)

    return {
        "hours": hours,
        "plans": plans,
        "registration_fee": reg_fee,
        "gym_info": gym_info,
    }