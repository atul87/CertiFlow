from __future__ import annotations
from app.billing.base import BaseBillingProvider
from app.billing.mock_provider import MockBillingProvider
from app.billing.stripe_provider import StripeBillingProvider
from app.core.config import settings


class BillingProviderAdapter:
    _provider_instance: BaseBillingProvider | None = None

    @classmethod
    def get_provider(cls) -> BaseBillingProvider:
        provider_name = (settings.BILLING_PROVIDER or "mock").lower().strip()
        if cls._provider_instance is not None and cls._provider_instance.name == provider_name:
            return cls._provider_instance

        if provider_name == "stripe":
            cls._provider_instance = StripeBillingProvider()
        elif provider_name == "mock":
            cls._provider_instance = MockBillingProvider()
        else:
            raise ValueError(f"Unsupported BILLING_PROVIDER: '{provider_name}'")

        return cls._provider_instance
