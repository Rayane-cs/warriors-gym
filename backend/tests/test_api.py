"""Unit tests for Warriors Gym Flask API auth, validation, and caching."""

from __future__ import annotations

import copy
import datetime as dt
import os
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

import app as api_module
import auth as auth_module

OWNER_ID = "11111111-1111-1111-1111-111111111111"
OTHER_USER_ID = "22222222-2222-2222-2222-222222222222"
SUPABASE_URL = "https://example-project.supabase.co"
ISSUER = f"{SUPABASE_URL}/auth/v1"
PUBLISHABLE_KEY = "sb_publishable_test_key"

VALID_PAYLOAD = {
    "hours": [
        {"key": "sat", "menClosed": False, "slots": [{"type": "men", "start": "07:00", "end": "11:30"}]},
        {"key": "sun", "menClosed": False, "slots": [{"type": "women", "start": "12:00", "end": "16:30"}]},
        {"key": "mon", "menClosed": False, "slots": [{"type": "women", "start": "08:00", "end": "12:00"}]},
        {"key": "tue", "menClosed": False, "slots": [{"type": "men", "start": "16:30", "end": "23:30"}]},
        {"key": "wed", "menClosed": False, "slots": [{"type": "men", "start": "07:00", "end": "11:30"}]},
        {"key": "thu", "menClosed": False, "slots": [{"type": "men", "start": "12:00", "end": "23:30"}]},
        {"key": "fri", "menClosed": True, "slots": [{"type": "women", "start": "14:00", "end": "17:00"}]},
    ],
    "plans": [
        {"id": "8", "sessions": 8, "standard": 2500, "student": 2200, "bestValue": False},
        {"id": "12", "sessions": 12, "standard": 3000, "student": 2600, "bestValue": False},
        {"id": "16", "sessions": 16, "standard": 3500, "student": 3000, "bestValue": True},
    ],
    "registrationFee": 500,
    "gymInfo": {
        "address": {
            "en": "66HP+92C Warriors gym, Ouled Fares 02000, Algeria",
            "fr": "66HP+92C Warriors gym, Ouled Fares 02000, Algérie",
            "ar": "66HP+92C ووريورز جيم، أولاد فارس 02000، الجزائر",
        },
        "landmark": {
            "en": "~1 km from UHBC",
            "fr": "À ~1 km de l'UHBC",
            "ar": "على بعد ~1 كم من الجامعة",
        },
        "phoneDisplay": "+213 559 38 37 87",
        "phoneHref": "tel:+213559383787",
        "whatsappHref": "",
        "mapsUrl": "https://maps.app.goo.gl/6w1LU4okLQCLzZY77",
        "instagramUrl": "https://www.instagram.com/warriors_gym.dz/?hl=en",
        "facebookUrl": "https://www.facebook.com/profile.php?id=100077509265355",
        "youtubeUrl": "https://www.youtube.com/watch?v=z-18H6qlFbY",
    },
}


class ApiSecurityTests(unittest.TestCase):
    def setUp(self) -> None:
        self.private_key = ec.generate_private_key(ec.SECP256R1())
        self.public_key = self.private_key.public_key()
        self.other_private_key = ec.generate_private_key(ec.SECP256R1())

        self.fake_jwks = MagicMock()
        self.fake_jwks.get_signing_key_from_jwt.return_value = SimpleNamespace(key=self.public_key)

        self.env_patch = patch.dict(
            os.environ,
            {
                "SUPABASE_URL": SUPABASE_URL,
                "SUPABASE_PUBLISHABLE_KEY": PUBLISHABLE_KEY,
                "OWNER_USER_ID": OWNER_ID,
            },
        )
        self.env_patch.start()
        self.jwks_patch = patch.object(auth_module, "_get_jwks_client", return_value=self.fake_jwks)
        self.jwks_patch.start()

        with api_module._rate_lock:
            api_module._rate_buckets.clear()
        self.decrypt_patch = patch.object(api_module, 'decrypt_envelope_payload', side_effect=lambda payload: payload)
        self.decrypt_patch.start()

        self.client = api_module.app.test_client()

    def tearDown(self) -> None:
        self.decrypt_patch.stop()
        self.jwks_patch.stop()
        self.env_patch.stop()

    def _mint_token(
        self,
        sub: str = OWNER_ID,
        aal: str = "aal2",
        iss: str = ISSUER,
        exp_delta: int = 3600,
        private_key=None,
    ) -> str:
        now = dt.datetime.now(dt.timezone.utc)
        payload = {
            "sub": sub,
            "aal": aal,
            "iss": iss,
            "aud": "authenticated",
            "exp": int((now + dt.timedelta(seconds=exp_delta)).timestamp()),
        }
        return jwt.encode(payload, private_key or self.private_key, algorithm="ES256")

    def test_get_content_sets_vercel_cdn_cache_header(self) -> None:
        fake_resp = MagicMock(status_code=200)
        fake_resp.json.return_value = [
            {
                "hours": VALID_PAYLOAD["hours"],
                "plans": VALID_PAYLOAD["plans"],
                "registration_fee": 500,
                "gym_info": VALID_PAYLOAD["gymInfo"],
                "version": 1,
                "updated_at": "2026-12-22T12:00:00Z",
            }
        ]
        with patch.object(api_module.requests, "get", return_value=fake_resp):
            resp = self.client.get("/api/content")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(
            resp.headers.get("Vercel-CDN-Cache-Control"),
            "max-age=30, stale-while-revalidate=30",
        )

    def test_logged_out_write_fails(self) -> None:
        resp = self.client.put("/api/content", json=VALID_PAYLOAD)
        self.assertEqual(resp.status_code, 401)
        self.assertIn("no-store", resp.headers.get("Cache-Control", ""))

    def test_aal1_password_only_write_succeeds(self) -> None:
        token = self._mint_token(sub=OWNER_ID, aal="aal1")
        fake_patch = MagicMock(status_code=200, content=b"[{}]")
        fake_patch.json.return_value = [
            {
                "hours": VALID_PAYLOAD["hours"],
                "plans": VALID_PAYLOAD["plans"],
                "registration_fee": 500,
                "gym_info": VALID_PAYLOAD["gymInfo"],
                "version": 2,
                "updated_at": "2026-12-22T13:00:00Z",
            }
        ]
        with patch.object(api_module.requests, "patch", return_value=fake_patch):
            resp = self.client.put(
                "/api/content",
                json=VALID_PAYLOAD,
                headers={"Authorization": f"Bearer {token}"},
            )
        self.assertEqual(resp.status_code, 200)

    def test_other_user_write_fails(self) -> None:
        token = self._mint_token(sub=OTHER_USER_ID, aal="aal2")
        resp = self.client.put(
            "/api/content",
            json=VALID_PAYLOAD,
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(resp.status_code, 403)

    def test_bad_signature_and_expired_token_fail(self) -> None:
        bad_sig = self._mint_token(private_key=self.other_private_key)
        resp = self.client.put(
            "/api/content",
            json=VALID_PAYLOAD,
            headers={"Authorization": f"Bearer {bad_sig}"},
        )
        self.assertEqual(resp.status_code, 401)

        expired = self._mint_token(exp_delta=-10)
        resp2 = self.client.put(
            "/api/content",
            json=VALID_PAYLOAD,
            headers={"Authorization": f"Bearer {expired}"},
        )
        self.assertEqual(resp2.status_code, 401)

    def test_invalid_inputs_fail(self) -> None:
        token = self._mint_token()
        headers = {"Authorization": f"Bearer {token}"}

        # Extra key
        bad1 = copy.deepcopy(VALID_PAYLOAD)
        bad1["extraField"] = "nope"
        self.assertEqual(self.client.put("/api/content", json=bad1, headers=headers).status_code, 422)

        # Bad time range (start >= end)
        bad2 = copy.deepcopy(VALID_PAYLOAD)
        bad2["hours"][0]["slots"][0]["start"] = "12:00"
        bad2["hours"][0]["slots"][0]["end"] = "10:00"
        self.assertEqual(self.client.put("/api/content", json=bad2, headers=headers).status_code, 422)

        # Negative price
        bad3 = copy.deepcopy(VALID_PAYLOAD)
        bad3["plans"][0]["standard"] = -100
        self.assertEqual(self.client.put("/api/content", json=bad3, headers=headers).status_code, 422)

        # Non-https URL
        bad4 = copy.deepcopy(VALID_PAYLOAD)
        bad4["gymInfo"]["instagramUrl"] = "http://instagram.com/warriors"
        self.assertEqual(self.client.put("/api/content", json=bad4, headers=headers).status_code, 422)

        # Bad phone format
        bad5 = copy.deepcopy(VALID_PAYLOAD)
        bad5["gymInfo"]["phoneHref"] = "javascript:alert(1)"
        self.assertEqual(self.client.put("/api/content", json=bad5, headers=headers).status_code, 422)

    def test_valid_owner_aal2_write_succeeds_and_forwards_token(self) -> None:
        token = self._mint_token(sub=OWNER_ID, aal="aal2")
        fake_patch = MagicMock(status_code=200, content=b"[{}]")
        fake_patch.json.return_value = [
            {
                "hours": VALID_PAYLOAD["hours"],
                "plans": VALID_PAYLOAD["plans"],
                "registration_fee": 500,
                "gym_info": VALID_PAYLOAD["gymInfo"],
                "version": 2,
                "updated_at": "2026-12-22T13:00:00Z",
            }
        ]
        with patch.object(api_module.requests, "patch", return_value=fake_patch) as mock_patch:
            resp = self.client.put(
                "/api/content",
                json=VALID_PAYLOAD,
                headers={"Authorization": f"Bearer {token}"},
            )

        self.assertEqual(resp.status_code, 200)
        self.assertIn("no-store", resp.headers.get("Cache-Control", ""))
        self.assertEqual(resp.get_json()["version"], 2)

        sent_headers = mock_patch.call_args.kwargs["headers"]
        self.assertEqual(sent_headers["Authorization"], f"Bearer {token}")
        self.assertEqual(sent_headers["apikey"], PUBLISHABLE_KEY)


if __name__ == "__main__":
    unittest.main()
