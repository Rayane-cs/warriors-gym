"""Supabase JWT verification (JWKS signature, expiry, issuer, owner ID, and aal2)."""

from __future__ import annotations

import threading
from typing import Any

import jwt
from jwt import PyJWKClient


class AuthError(Exception):
    """Authentication or authorization error with safe HTTP status code."""

    def __init__(self, message: str, status_code: int = 401) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


_jwks_clients: dict[str, PyJWKClient] = {}
_jwks_lock = threading.Lock()


def _get_jwks_client(supabase_url: str) -> PyJWKClient:
    jwks_url = f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
    with _jwks_lock:
        client = _jwks_clients.get(jwks_url)
        if client is None:
            client = PyJWKClient(jwks_url, cache_keys=True, lifespan=3600)
            _jwks_clients[jwks_url] = client
        return client


def extract_bearer_token(auth_header: str | None) -> str:
    if not auth_header:
        raise AuthError("Authentication required.", 401)
    parts = auth_header.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise AuthError("Authentication required.", 401)
    return parts[1].strip()


def verify_owner_jwt(
    token: str,
    supabase_url: str,
    owner_user_id: str,
    jwks_client: Any = None,
) -> dict[str, Any]:
    """Verify JWT signature, expiry, issuer, audience, owner sub, and aal2 claim."""
    if not supabase_url or not owner_user_id:
        raise AuthError("Server authentication is not configured.", 500)

    issuer = f"{supabase_url.rstrip('/')}/auth/v1"
    client = jwks_client or _get_jwks_client(supabase_url)

    try:
        signing_key = client.get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "RS256"],
            issuer=issuer,
            audience="authenticated",
            options={"require": ["exp", "iss", "sub", "aud"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise AuthError("Session expired. Please sign in again.", 401) from exc
    except Exception as exc:
        raise AuthError("Invalid authentication token.", 401) from exc

    if str(claims.get("sub", "")) != str(owner_user_id):
        raise AuthError("Access denied.", 403)

    if claims.get("aal") != "aal2":
        raise AuthError("Two-factor authentication is required.", 403)

    return claims
