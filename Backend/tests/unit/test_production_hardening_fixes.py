from __future__ import annotations

import hashlib
import hmac
import json
import time
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from cryptography.fernet import Fernet
from httpx import AsyncClient

from app.billing.stripe_provider import StripeBillingProvider
from app.core.crypto import decrypt_secret, encrypt_secret
from app.core.database import DatabaseManager
from app.core.exceptions import ValidationError
from app.providers.base import EmailMessage
from app.providers.factory import get_email_provider
from app.providers.sendgrid import SendGridEmailProvider
from app.security.webhooks import WebhookSecurity
from app.services.storage.providers import LocalStorageProvider


def test_mongodb_uri_credential_masking():
    masked = DatabaseManager._mask_uri("mongodb+srv://admin:SuperSecret123@cluster0.mongodb.net/certiflow")
    assert "SuperSecret123" not in masked
    assert "admin:***@cluster0.mongodb.net" in masked

    plain = DatabaseManager._mask_uri("mongodb://localhost:27017")
    assert plain == "mongodb://localhost:27017"


def test_crypto_round_trip():
    token = encrypt_secret("whsec_super_secret_key_value")
    assert token != "whsec_super_secret_key_value"
    assert decrypt_secret(token) == "whsec_super_secret_key_value"


@pytest.mark.asyncio
async def test_local_storage_blocks_path_traversal(tmp_path):
    provider = LocalStorageProvider(base_dir=str(tmp_path))
    with pytest.raises(ValueError):
        await provider.save_file("../../etc/passwd", b"evil")
    with pytest.raises(ValueError):
        await provider.read_file("../outside.txt")


def test_webhook_ssrf_blocks_loopback_private_ipv6_and_metadata():
    for bad_url in (
        "http://127.0.0.1:8000/hook",
        "http://[::1]:8000/hook",
        "http://10.0.0.1/internal",
        "http://169.254.169.254/latest/meta-data/",
        "file:///etc/passwd",
        "ftp://example.com/resource",
    ):
        with pytest.raises(ValidationError):
            WebhookSecurity.validate_destination_url(bad_url)


def test_stripe_webhook_verification_and_parse():
    provider = StripeBillingProvider(secret_key="stripe-test-key-placeholder")
    secret = "whsec_test_stripe_secret_value"
    payload_dict = {
        "id": "evt_test_123",
        "type": "checkout.session.completed",
        "data": {
            "object": {
                "id": "cs_test_1",
                "subscription": "sub_123",
                "metadata": {
                    "organization_id": "65b9f1a0d8e4c7b2a19e0001",
                    "plan_id": "pro",
                    "billing_interval": "monthly",
                },
            }
        },
    }
    raw = json.dumps(payload_dict).encode("utf-8")
    ts = int(time.time())
    signed = f"{ts}.{raw.decode('utf-8')}".encode("utf-8")
    sig = hmac.new(secret.encode("utf-8"), signed, hashlib.sha256).hexdigest()
    header = f"t={ts},v1={sig}"

    assert provider.verify_webhook_signature(raw, header, secret) is True
    assert provider.verify_webhook_signature(raw, f"t={ts},v1=deadbeef", secret) is False
    parsed = provider.parse_event(raw, header)
    assert parsed["type"] == "checkout.completed"
    assert parsed["data"]["organization_id"] == "65b9f1a0d8e4c7b2a19e0001"
    assert parsed["data"]["plan_id"] == "pro"


@pytest.mark.asyncio
async def test_sendgrid_email_provider_sends_v3_payload():
    provider = SendGridEmailProvider(api_key="SG.test_key")
    mock_resp = MagicMock()
    mock_resp.status_code = 202
    mock_resp.headers = {"X-Message-Id": "sg-msg-123"}

    with patch("app.providers.sendgrid.httpx.AsyncClient") as mock_client_cls:
        mock_client = AsyncMock()
        mock_client.post.return_value = mock_resp
        mock_client_cls.return_value.__aenter__.return_value = mock_client

        result = await provider.send_email(
            EmailMessage(
                to_email="alice@example.com",
                to_name="Alice",
                from_email="noreply@certiflow.io",
                from_name="CertiFlow",
                subject="Hello",
                html_body="<p>Hi</p>",
                text_body="Hi",
            )
        )

    assert result.success is True
    assert result.provider_message_id == "sg-msg-123"
    assert result.provider == "sendgrid"


@pytest.mark.asyncio
async def test_email_provider_factory_decrypts_encrypted_secrets():
    enc_pw = f"enc:{encrypt_secret('smtp-secret-pass')}"
    provider = get_email_provider(
        {
            "provider": "smtp",
            "smtp_host": "smtp.example.com",
            "smtp_port": 587,
            "smtp_username": "user",
            "smtp_password": enc_pw,
        }
    )
    assert getattr(provider, "password", None) == "smtp-secret-pass"


@pytest.mark.asyncio
async def test_logout_clears_cookies_even_with_invalid_token(client: AsyncClient):
    resp = await client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": "Bearer expired.invalid.jwt"},
    )
    assert resp.status_code == 200
    assert resp.json()["success"] is True
    set_cookies = resp.headers.get_list("set-cookie")
    joined = "\n".join(set_cookies)
    assert "certiflow_access_token" in joined
    assert "certiflow_refresh_token" in joined


@pytest.mark.asyncio
async def test_profile_password_change_and_sessions_flow(client: AsyncClient):
    email = f"hardening_{int(time.time() * 1000)}@example.com"
    reg = await client.post(
        "/api/v1/auth/register",
        json={"name": "Original Name", "email": email, "password": "Password123!"},
    )
    assert reg.status_code == 201
    token = reg.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Update profile
    patch_resp = await client.patch(
        "/api/v1/auth/me",
        json={"name": "Updated Admin"},
        headers=headers,
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["data"]["name"] == "Updated Admin"

    # List active sessions
    sess_resp = await client.get("/api/v1/auth/sessions", headers=headers)
    assert sess_resp.status_code == 200
    sessions = sess_resp.json()["data"]
    assert len(sessions) >= 1

    # Change password
    ch_resp = await client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "Password123!", "new_password": "NewPassword456!"},
        headers=headers,
    )
    assert ch_resp.status_code == 200

    # Login with new password succeeds
    login_resp = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "NewPassword456!"},
    )
    assert login_resp.status_code == 200

    # Forgot password executes without error & dispatches provider call
    fp_resp = await client.post("/api/v1/auth/forgot-password", json={"email": email})
    assert fp_resp.status_code == 200
    assert fp_resp.json()["data"]["reset_token"]
