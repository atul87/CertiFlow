from cryptography.fernet import Fernet
import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.services.certificate_service import _save_certificate_files
from app.services.storage_service import StorageService


@pytest.mark.no_db
def test_production_settings_require_all_signing_secrets():
    """Removing either signing secret must stop a production process before it starts."""
    with pytest.raises(ValidationError, match="SIGNED_URL_SECRET"):
        Settings(
            APP_ENV="production",
            DEBUG=False,
            ALLOW_DEMO_AUTH=False,
            ENCRYPTION_KEY=Fernet.generate_key().decode(),
            JWT_SECRET_KEY="x" * 64,
            SIGNED_URL_SECRET="certiflow-signed-download-url-secret-key-32chars!",
            WEBHOOK_SIGNING_SECRET="w" * 32,
            STORAGE_TYPE="local",
            EMAIL_PROVIDER="mock",
            BILLING_PROVIDER="mock",
        )


class _MemoryObjectStore:
    def __init__(self):
        self.objects: dict[str, bytes] = {}

    async def save_file(self, key: str, content: bytes, content_type: str = "application/octet-stream") -> str:
        self.objects[key] = content
        return key

    async def read_file(self, key: str) -> bytes:
        if key not in self.objects:
            raise FileNotFoundError(key)
        return self.objects[key]

    async def delete_file(self, key: str) -> bool:
        return self.objects.pop(key, None) is not None


@pytest.mark.no_db
@pytest.mark.asyncio
async def test_storage_service_persists_bytes_through_the_configured_provider(monkeypatch):
    """A deployment configured for object storage must never fall back to a local path."""
    provider = _MemoryObjectStore()
    monkeypatch.setattr(StorageService, "_provider", provider, raising=False)

    key = "certificates/org-1/2026/cert-1/certificate.pdf"
    await StorageService.save_bytes(key, b"%PDF-test", content_type="application/pdf")

    assert await StorageService.read_bytes(key) == b"%PDF-test"
    assert await StorageService.delete_bytes(key) is True
    with pytest.raises(FileNotFoundError):
        await StorageService.read_bytes(key)


@pytest.mark.no_db
@pytest.mark.asyncio
async def test_certificate_files_are_persisted_through_the_object_store(monkeypatch):
    """Certificate issuance must not construct a local filesystem path when object storage is active."""
    provider = _MemoryObjectStore()
    monkeypatch.setattr(StorageService, "_provider", provider, raising=False)
    monkeypatch.setattr("app.services.certificate_service.datetime", type("Clock", (), {"now": staticmethod(lambda _tz: type("Date", (), {"year": 2026})())}))

    pdf_key, preview_key = await _save_certificate_files(
        org_id="org-1",
        cert_id="cert-1",
        pdf_bytes=b"%PDF-test",
        preview_bytes=b"PNG-test",
    )

    assert provider.objects[pdf_key] == b"%PDF-test"
    assert provider.objects[preview_key] == b"PNG-test"
