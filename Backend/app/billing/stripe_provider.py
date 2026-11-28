"""
Stripe Billing Provider implementing BaseBillingProvider via Stripe REST API + httpx.
Supports Stripe Customers, Checkout Sessions, Subscription Cancellation, and HMAC-SHA256 Webhook verification.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
import time
from typing import Any, Dict, Optional

import httpx

from app.billing.base import BaseBillingProvider
from app.core.config import settings

logger = logging.getLogger(__name__)


class StripeBillingProvider(BaseBillingProvider):
    """Production Stripe billing integration via REST API."""

    API_BASE = "https://api.stripe.com/v1"
    WEBHOOK_TOLERANCE_SECONDS = 300

    def __init__(self, secret_key: Optional[str] = None, timeout: float = 20.0):
        self.secret_key = (secret_key or getattr(settings, "STRIPE_SECRET_KEY", "") or "").strip()
        self.timeout = timeout

    @property
    def name(self) -> str:
        return "stripe"

    def _headers(self) -> Dict[str, str]:
        if not self.secret_key:
            raise RuntimeError("STRIPE_SECRET_KEY is not configured.")
        return {"Authorization": f"Bearer {self.secret_key}"}

    async def create_customer(
        self,
        org_id: str,
        email: str,
        name: Optional[str] = None,
    ) -> str:
        payload: Dict[str, str] = {
            "email": email,
            "metadata[organization_id]": org_id,
        }
        if name:
            payload["name"] = name

        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.post(
                f"{self.API_BASE}/customers",
                data=payload,
                headers=self._headers(),
            )
        if resp.status_code >= 400:
            raise RuntimeError(f"Stripe customer creation failed ({resp.status_code}): {resp.text[:300]}")
        return resp.json()["id"]

    async def create_checkout_session(
        self,
        customer_id: str,
        plan_id: str,
        billing_interval: str,
        success_url: Optional[str] = None,
        cancel_url: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, str]:
        base_url = settings.APP_BASE_URL.rstrip("/")
        ok_url = success_url or f"{base_url}/app/billing?checkout=success&session_id={{CHECKOUT_SESSION_ID}}"
        abort_url = cancel_url or f"{base_url}/app/billing?checkout=cancelled"

        price_id = self._resolve_price_id(plan_id, billing_interval)
        payload: Dict[str, str] = {
            "mode": "subscription",
            "customer": customer_id,
            "success_url": ok_url,
            "cancel_url": abort_url,
            "line_items[0][price]": price_id,
            "line_items[0][quantity]": "1",
        }
        if metadata:
            for k, v in metadata.items():
                payload[f"metadata[{k}]"] = str(v)

        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.post(
                f"{self.API_BASE}/checkout/sessions",
                data=payload,
                headers=self._headers(),
            )
        if resp.status_code >= 400:
            raise RuntimeError(f"Stripe checkout creation failed ({resp.status_code}): {resp.text[:300]}")
        data = resp.json()
        return {
            "checkout_url": data["url"],
            "session_id": data["id"],
            "provider": self.name,
        }

    def _resolve_price_id(self, plan_id: str, billing_interval: str) -> str:
        """Resolve Stripe Price ID from settings lookup or explicit price_ prefix."""
        if plan_id.startswith("price_"):
            return plan_id
        env_key = f"STRIPE_PRICE_{plan_id.upper()}_{billing_interval.upper()}"
        configured = getattr(settings, env_key, None)
        if configured:
            return str(configured)
        price_map = getattr(settings, "STRIPE_PRICE_IDS", None)
        if isinstance(price_map, dict):
            key = f"{plan_id.lower()}:{billing_interval.lower()}"
            if key in price_map:
                return str(price_map[key])
        raise ValueError(
            f"Stripe price ID is not configured for plan '{plan_id}' ({billing_interval}). Set {env_key}."
        )

    async def cancel_subscription(
        self,
        provider_subscription_id: str,
        immediate: bool = False,
    ) -> bool:
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            if immediate:
                resp = await client.delete(
                    f"{self.API_BASE}/subscriptions/{provider_subscription_id}",
                    headers=self._headers(),
                )
            else:
                resp = await client.post(
                    f"{self.API_BASE}/subscriptions/{provider_subscription_id}",
                    data={"cancel_at_period_end": "true"},
                    headers=self._headers(),
                )
        return resp.status_code < 400

    def verify_webhook_signature(
        self,
        payload: bytes,
        signature_header: str,
        secret: str,
    ) -> bool:
        if not signature_header or not secret:
            return False

        parts: Dict[str, str] = {}
        signatures_v1: list[str] = []
        for item in signature_header.split(","):
            if "=" not in item:
                continue
            k, v = item.strip().split("=", 1)
            if k == "v1":
                signatures_v1.append(v)
            else:
                parts[k] = v

        timestamp_str = parts.get("t")
        if not timestamp_str or not signatures_v1:
            return False

        try:
            timestamp = int(timestamp_str)
        except ValueError:
            return False

        if abs(time.time() - timestamp) > self.WEBHOOK_TOLERANCE_SECONDS:
            return False

        signed_payload = f"{timestamp}.{payload.decode('utf-8', errors='replace')}".encode("utf-8")
        expected = hmac.new(secret.encode("utf-8"), signed_payload, hashlib.sha256).hexdigest()
        return any(hmac.compare_digest(expected, sig) for sig in signatures_v1)

    def parse_event(
        self,
        payload: bytes,
        signature_header: Optional[str] = None,
    ) -> Dict[str, Any]:
        raw = json.loads(payload.decode("utf-8"))
        stripe_type = raw.get("type", "")
        obj = (raw.get("data") or {}).get("object") or {}

        event_map = {
            "checkout.session.completed": "checkout.completed",
            "invoice.payment_succeeded": "invoice.paid",
            "invoice.paid": "invoice.paid",
            "invoice.payment_failed": "invoice.payment_failed",
            "customer.subscription.deleted": "subscription.cancelled",
            "customer.subscription.updated": "subscription.updated",
        }
        normalized_type = event_map.get(stripe_type, stripe_type)

        metadata = obj.get("metadata") or {}
        normalized_data: Dict[str, Any] = {
            **obj,
            "metadata": metadata,
            "organization_id": metadata.get("organization_id"),
            "plan_id": metadata.get("plan_id"),
            "billing_interval": metadata.get("billing_interval", "monthly"),
            "provider_subscription_id": obj.get("subscription") or obj.get("id"),
        }
        return {
            "id": raw.get("id"),
            "type": normalized_type,
            "data": normalized_data,
        }
