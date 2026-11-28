"""
Shared symmetric encryption helpers (Fernet) for sensitive secrets at rest:
- Ed25519 private keys
- Outbound webhook HMAC signing secrets
- Per-organization SMTP / email provider credentials
"""
from __future__ import annotations

import base64
import hashlib
from typing import Optional

from cryptography.fernet import Fernet, InvalidToken
from app.core.config import settings


def get_fernet() -> Fernet:
    """
    Resolve configured Fernet cipher instance.
    Production & staging require an explicit valid ENCRYPTION_KEY.
    Development & test deterministically derive a 32-byte key from JWT_SECRET_KEY when unset.
    """
    raw_key = getattr(settings, "ENCRYPTION_KEY", None)
    if raw_key:
        key_bytes = raw_key.encode("utf-8") if isinstance(raw_key, str) else raw_key
        return Fernet(key_bytes)

    if settings.APP_ENV.lower() in ("production", "staging"):
        raise RuntimeError(
            "ENCRYPTION_KEY must be set to a valid Fernet key in production/staging environments."
        )

    digest = hashlib.sha256(settings.JWT_SECRET_KEY.encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def _get_legacy_dev_fernet() -> Fernet:
    """Legacy fallback derivation kept solely to decrypt pre-existing local dev/test rows."""
    key_bytes = base64.urlsafe_b64encode(
        settings.JWT_SECRET_KEY.encode("utf-8")[:32].ljust(32, b"0")
    )
    return Fernet(key_bytes)


def encrypt_secret(plaintext: str) -> str:
    """Encrypt a UTF-8 plaintext secret using Fernet and return token string."""
    if not plaintext:
        return ""
    token = get_fernet().encrypt(plaintext.encode("utf-8"))
    return token.decode("utf-8")


def decrypt_secret(ciphertext: str, allow_legacy_dev_fallback: bool = False) -> str:
    """Decrypt a Fernet token string back into UTF-8 plaintext."""
    if not ciphertext:
        return ""
    raw = ciphertext.encode("utf-8")
    try:
        return get_fernet().decrypt(raw).decode("utf-8")
    except InvalidToken:
        if (
            allow_legacy_dev_fallback
            and not getattr(settings, "ENCRYPTION_KEY", None)
            and settings.APP_ENV.lower() not in ("production", "staging")
        ):
            return _get_legacy_dev_fernet().decrypt(raw).decode("utf-8")
        raise
