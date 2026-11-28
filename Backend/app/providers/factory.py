from __future__ import annotations
from typing import Optional, Dict, Any
from app.core.config import settings
from app.core.crypto import decrypt_secret
from app.providers.base import EmailProvider
from app.providers.mock import MockEmailProvider
from app.providers.sendgrid import SendGridEmailProvider
from app.providers.smtp import SMTPEmailProvider


def _maybe_decrypt(value: Optional[str]) -> Optional[str]:
    if not value:
        return value
    if value.startswith("enc:"):
        try:
            return decrypt_secret(value[4:])
        except Exception:
            return None
    return value


def get_email_provider(org_settings: Optional[Dict[str, Any]] = None) -> EmailProvider:
    """
    Factory returning the configured EmailProvider.
    Uses organization-level settings if provided, otherwise falls back to system config.
    """
    provider_name = (org_settings.get("provider") if org_settings else None) or settings.EMAIL_PROVIDER
    provider_name = provider_name.lower().strip()

    if provider_name == "smtp":
        host = (org_settings.get("smtp_host") if org_settings else None) or settings.SMTP_HOST
        port = int((org_settings.get("smtp_port") if org_settings else None) or settings.SMTP_PORT)
        username = (org_settings.get("smtp_username") if org_settings else None) or settings.SMTP_USERNAME
        raw_password = (org_settings.get("smtp_password") if org_settings else None) or settings.SMTP_PASSWORD
        password = _maybe_decrypt(raw_password)
        use_tls = (
            org_settings.get("smtp_use_tls")
            if org_settings and "smtp_use_tls" in org_settings
            else settings.SMTP_USE_TLS
        )
        return SMTPEmailProvider(host=host, port=port, username=username, password=password, use_tls=bool(use_tls))

    if provider_name == "sendgrid":
        raw_api_key = (org_settings.get("api_key") if org_settings else None) or settings.SENDGRID_API_KEY
        api_key = _maybe_decrypt(raw_api_key) or ""
        return SendGridEmailProvider(api_key=api_key)

    # Default to MockEmailProvider for tests and safe local dev
    return MockEmailProvider()
