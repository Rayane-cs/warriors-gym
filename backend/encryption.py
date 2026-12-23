"""RSA-OAEP-SHA256 + AES-256-GCM envelope decryption for write payloads."""

from __future__ import annotations

import base64
import json
import os
from typing import Any

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ENVELOPE_KEYS = frozenset({"encryptedKey", "iv", "ciphertext"})


class EnvelopeError(ValueError):
    """Raised when an encrypted write envelope is missing, malformed, or undecryptable."""

    def __init__(self, message: str = "Invalid encrypted payload.", status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


def _load_private_key():
    pem_raw = os.getenv("PAYLOAD_PRIVATE_KEY_PEM", "").strip()
    if not pem_raw:
        raise EnvelopeError("Payload decryption is not configured.", status_code=500)
    pem_bytes = pem_raw.replace("\\n", "\n").encode("utf-8")
    try:
        return serialization.load_pem_private_key(pem_bytes, password=None)
    except Exception as exc:
        raise EnvelopeError("Payload decryption key is invalid.", status_code=500) from exc


def _b64decode_field(value: Any, field_name: str) -> bytes:
    if not isinstance(value, str) or not value.strip():
        raise EnvelopeError(f"Missing or invalid {field_name}.", status_code=400)
    try:
        return base64.b64decode(value, validate=True)
    except Exception as exc:
        raise EnvelopeError(f"Invalid base64 in {field_name}.", status_code=400) from exc


def decrypt_envelope_payload(envelope: Any) -> Any:
    """Decrypt {encryptedKey, iv, ciphertext} and parse the resulting JSON object."""
    if not isinstance(envelope, dict) or set(envelope.keys()) != ENVELOPE_KEYS:
        raise EnvelopeError("Request body must be a valid encrypted envelope.", status_code=400)

    encrypted_key = _b64decode_field(envelope["encryptedKey"], "encryptedKey")
    iv = _b64decode_field(envelope["iv"], "iv")
    ciphertext = _b64decode_field(envelope["ciphertext"], "ciphertext")

    if len(iv) != 12:
        raise EnvelopeError("Invalid IV length.", status_code=400)

    private_key = _load_private_key()

    try:
        aes_key = private_key.decrypt(
            encrypted_key,
            padding.OAEP(
                mgf=padding.MGF1(algorithm=hashes.SHA256()),
                algorithm=hashes.SHA256(),
                label=None,
            ),
        )
        plaintext = AESGCM(aes_key).decrypt(iv, ciphertext, None)
        return json.loads(plaintext.decode("utf-8"))
    except Exception as exc:
        raise EnvelopeError("Could not decrypt payload.", status_code=400) from exc