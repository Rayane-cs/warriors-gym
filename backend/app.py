"""Warriors Gym Owner Dashboard API (Flask on Vercel)."""

from __future__ import annotations

import os
from typing import Any

import requests
from flask import Flask, Response, jsonify, request

from auth import AuthError, extract_bearer_token, verify_owner_jwt
from validation import ValidationError, validate_content_payload

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 32 * 1024  # 32 KB limit

CDN_CACHE_HEADER = "max-age=300, stale-while-revalidate=60"
PUBLIC_CACHE_HEADER = "public, max-age=60, s-maxage=300, stale-while-revalidate=60"
NO_STORE_HEADER = "no-store, no-cache, must-revalidate, private"


def _config() -> dict[str, str]:
    return {
        "supabase_url": os.getenv("SUPABASE_URL", "").strip().rstrip("/"),
        "publishable_key": os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip(),
        "owner_user_id": os.getenv("OWNER_USER_ID", "").strip(),
    }


def _supabase_headers(publishable_key: str, user_token: str | None = None) -> dict[str, str]:
    headers = {
        "apikey": publishable_key,
        "Content-Type": "application/json",
    }
    if user_token:
        headers["Authorization"] = f"Bearer {user_token}"
    return headers


def _format_row(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "hours": row.get("hours", []),
        "plans": row.get("plans", []),
        "registrationFee": row.get("registration_fee", 0),
        "gymInfo": row.get("gym_info", {}),
        "version": row.get("version", 1),
        "updatedAt": row.get("updated_at"),
    }


@app.after_request
def _apply_security_headers(response: Response) -> Response:
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


@app.errorhandler(413)
def _handle_payload_too_large(_err: Any):
    resp = jsonify({"error": "Request body is too large."})
    resp.headers["Cache-Control"] = NO_STORE_HEADER
    return resp, 413


@app.errorhandler(404)
def _handle_not_found(_err: Any):
    resp = jsonify({"error": "Not found."})
    resp.headers["Cache-Control"] = NO_STORE_HEADER
    return resp, 404


@app.errorhandler(405)
def _handle_method_not_allowed(_err: Any):
    resp = jsonify({"error": "Method not allowed."})
    resp.headers["Cache-Control"] = NO_STORE_HEADER
    return resp, 405


@app.errorhandler(Exception)
def _handle_unexpected_error(_err: Any):
    resp = jsonify({"error": "An unexpected error occurred."})
    resp.headers["Cache-Control"] = NO_STORE_HEADER
    return resp, 500


@app.get("/")
def root():
    resp = jsonify({"service": "warriors-gym-api", "ok": True})
    resp.headers["Cache-Control"] = NO_STORE_HEADER
    return resp, 200


@app.get("/api/health")
def health():
    resp = jsonify({"ok": True})
    resp.headers["Cache-Control"] = NO_STORE_HEADER
    return resp, 200


@app.get("/api/content")
def get_content():
    cfg = _config()
    if not cfg["supabase_url"] or not cfg["publishable_key"]:
        resp = jsonify({"error": "Service unavailable."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 503

    try:
        upstream = requests.get(
            f"{cfg['supabase_url']}/rest/v1/gym_content",
            params={
                "id": "eq.1",
                "select": "hours,plans,registration_fee,gym_info,version,updated_at",
            },
            headers=_supabase_headers(cfg["publishable_key"]),
            timeout=8,
        )
    except requests.RequestException:
        resp = jsonify({"error": "Could not load gym content."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 502

    if upstream.status_code != 200:
        resp = jsonify({"error": "Could not load gym content."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 502

    rows = upstream.json()
    if not isinstance(rows, list) or not rows:
        resp = jsonify({"error": "Content not found."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 404

    resp = jsonify(_format_row(rows[0]))
    resp.headers["Cache-Control"] = PUBLIC_CACHE_HEADER
    resp.headers["Vercel-CDN-Cache-Control"] = CDN_CACHE_HEADER
    return resp, 200


def _authenticate_owner() -> tuple[str, dict[str, str]]:
    cfg = _config()
    if not cfg["supabase_url"] or not cfg["publishable_key"] or not cfg["owner_user_id"]:
        raise AuthError("Server authentication is not configured.", 500)
    token = extract_bearer_token(request.headers.get("Authorization"))
    verify_owner_jwt(
        token=token,
        supabase_url=cfg["supabase_url"],
        owner_user_id=cfg["owner_user_id"],
    )
    return token, cfg


@app.put("/api/content")
def update_content():
    try:
        token, cfg = _authenticate_owner()
    except AuthError as err:
        resp = jsonify({"error": err.message})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, err.status_code

    raw = request.get_json(silent=True)
    if raw is None:
        resp = jsonify({"error": "Invalid JSON body."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 400

    try:
        validated = validate_content_payload(raw)
    except ValidationError as err:
        resp = jsonify({"error": str(err)})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 400

    headers = _supabase_headers(cfg["publishable_key"], user_token=token)
    headers["Prefer"] = "return=representation"

    try:
        upstream = requests.patch(
            f"{cfg['supabase_url']}/rest/v1/gym_content",
            params={
                "id": "eq.1",
                "select": "hours,plans,registration_fee,gym_info,version,updated_at",
            },
            headers=headers,
            json=validated,
            timeout=10,
        )
    except requests.RequestException:
        resp = jsonify({"error": "Could not save changes."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 502

    if upstream.status_code in (401, 403):
        resp = jsonify({"error": "Access denied."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, upstream.status_code

    if upstream.status_code not in (200, 204):
        resp = jsonify({"error": "Could not save changes."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 502

    rows = upstream.json() if upstream.content else []
    if not isinstance(rows, list) or not rows:
        resp = jsonify({"error": "Access denied."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 403

    resp = jsonify(_format_row(rows[0]))
    resp.headers["Cache-Control"] = NO_STORE_HEADER
    return resp, 200


@app.get("/api/content/history")
def get_history():
    try:
        token, cfg = _authenticate_owner()
    except AuthError as err:
        resp = jsonify({"error": err.message})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, err.status_code

    try:
        upstream = requests.get(
            f"{cfg['supabase_url']}/rest/v1/gym_content_history",
            params={
                "select": "id,version,saved_at",
                "order": "saved_at.desc",
                "limit": "20",
            },
            headers=_supabase_headers(cfg["publishable_key"], user_token=token),
            timeout=8,
        )
    except requests.RequestException:
        resp = jsonify({"error": "Could not load history."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 502

    if upstream.status_code != 200:
        resp = jsonify({"error": "Could not load history."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 403 if upstream.status_code in (401, 403) else 502

    items = upstream.json() if isinstance(upstream.json(), list) else []
    resp = jsonify({"history": items})
    resp.headers["Cache-Control"] = NO_STORE_HEADER
    return resp, 200


@app.post("/api/content/undo")
def undo_content():
    try:
        token, cfg = _authenticate_owner()
    except AuthError as err:
        resp = jsonify({"error": err.message})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, err.status_code

    headers = _supabase_headers(cfg["publishable_key"], user_token=token)
    try:
        hist_resp = requests.get(
            f"{cfg['supabase_url']}/rest/v1/gym_content_history",
            params={
                "select": "id,hours,plans,registration_fee,gym_info,version,saved_at",
                "order": "saved_at.desc",
                "limit": "1",
            },
            headers=headers,
            timeout=8,
        )
    except requests.RequestException:
        resp = jsonify({"error": "Could not load previous version."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 502

    if hist_resp.status_code != 200:
        resp = jsonify({"error": "Access denied."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 403 if hist_resp.status_code in (401, 403) else 502

    hist_rows = hist_resp.json()
    if not isinstance(hist_rows, list) or not hist_rows:
        resp = jsonify({"error": "No previous version available."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 404

    prev = hist_rows[0]
    patch_headers = dict(headers)
    patch_headers["Prefer"] = "return=representation"

    try:
        patch_resp = requests.patch(
            f"{cfg['supabase_url']}/rest/v1/gym_content",
            params={
                "id": "eq.1",
                "select": "hours,plans,registration_fee,gym_info,version,updated_at",
            },
            headers=patch_headers,
            json={
                "hours": prev["hours"],
                "plans": prev["plans"],
                "registration_fee": prev["registration_fee"],
                "gym_info": prev["gym_info"],
            },
            timeout=10,
        )
    except requests.RequestException:
        resp = jsonify({"error": "Could not restore previous version."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 502

    if patch_resp.status_code not in (200, 204):
        resp = jsonify({"error": "Could not restore previous version."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 403 if patch_resp.status_code in (401, 403) else 502

    rows = patch_resp.json() if patch_resp.content else []
    if not isinstance(rows, list) or not rows:
        resp = jsonify({"error": "Access denied."})
        resp.headers["Cache-Control"] = NO_STORE_HEADER
        return resp, 403

    resp = jsonify(_format_row(rows[0]))
    resp.headers["Cache-Control"] = NO_STORE_HEADER
    return resp, 200
