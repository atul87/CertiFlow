"""
SendGrid HTTP v3 Email Provider adapter using async httpx (zero extra SDK deps).
"""
from __future__ import annotations

import base64
import logging
from typing import Any, Dict, List

import httpx

from app.providers.base import EmailMessage, EmailProvider, SendResult

logger = logging.getLogger(__name__)


class SendGridEmailProvider(EmailProvider):
    """SendGrid REST API v3 mail/send provider."""

    provider_name: str = "sendgrid"
    API_URL = "https://api.sendgrid.com/v3/mail/send"

    def __init__(self, api_key: str, timeout: float = 20.0):
        self.api_key = (api_key or "").strip()
        self.timeout = timeout

    async def send_email(self, message: EmailMessage) -> SendResult:
        if not self.api_key:
            return SendResult(
                success=False,
                provider="sendgrid",
                error_code="MISSING_API_KEY",
                error_message="SendGrid API key is not configured.",
                retryable=False,
            )

        to_entry: Dict[str, str] = {"email": message.to_email}
        if message.to_name:
            to_entry["name"] = message.to_name

        content_blocks: List[Dict[str, str]] = []
        if message.text_body:
            content_blocks.append({"type": "text/plain", "value": message.text_body})
        content_blocks.append({
            "type": "text/html",
            "value": message.html_body or message.text_body or message.subject,
        })

        payload: Dict[str, Any] = {
            "personalizations": [{"to": [to_entry]}],
            "from": {"email": message.from_email, "name": message.from_name or "CertiFlow"},
            "subject": message.subject,
            "content": content_blocks,
        }
        if message.reply_to:
            payload["reply_to"] = {"email": message.reply_to}
        if message.headers:
            payload["headers"] = message.headers

        if message.attachments:
            payload["attachments"] = [
                {
                    "content": base64.b64encode(att.content).decode("ascii"),
                    "filename": att.filename,
                    "type": att.content_type or "application/pdf",
                    "disposition": "attachment",
                }
                for att in message.attachments
                if att.content
            ]

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                resp = await client.post(
                    self.API_URL,
                    json=payload,
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                    },
                )
            if resp.status_code in (200, 201, 202):
                msg_id = resp.headers.get("X-Message-Id", "")
                return SendResult(
                    success=True,
                    provider_message_id=msg_id,
                    provider="sendgrid",
                )
            retryable = resp.status_code >= 500 or resp.status_code == 429
            logger.warning("SendGrid delivery failed (%s): %s", resp.status_code, resp.text[:300])
            return SendResult(
                success=False,
                provider="sendgrid",
                error_code=f"HTTP_{resp.status_code}",
                error_message=f"SendGrid HTTP {resp.status_code}: {resp.text[:200]}",
                retryable=retryable,
            )
        except Exception as exc:
            logger.exception("SendGrid request failed: %s", exc)
            return SendResult(
                success=False,
                provider="sendgrid",
                error_code="NETWORK_ERROR",
                error_message=str(exc),
                retryable=True,
            )
