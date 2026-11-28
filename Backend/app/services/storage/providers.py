"""
Pluggable Object Storage Providers (Local filesystem & S3-compatible object stores).
Supports both unit-tested provider instances and singleton application StorageService delegation.
"""
from __future__ import annotations

import asyncio
import logging
from abc import ABC, abstractmethod
from pathlib import Path, PurePosixPath
from typing import Any, Dict, Optional

from app.core.config import settings

logger = logging.getLogger(__name__)


def _sanitize_key(key: str) -> str:
    """Normalize and reject path traversal attempts in storage keys."""
    if not key or "\x00" in key:
        raise ValueError("Invalid storage key")
    normalized = key.replace("\\", "/").lstrip("/")
    pure = PurePosixPath(normalized)
    if pure.is_absolute() or any(part in ("..", "") for part in pure.parts):
        raise ValueError(f"Unsafe storage key rejected: {key!r}")
    return "/".join(pure.parts)


class StorageProvider(ABC):
    @abstractmethod
    async def save_file(
        self,
        key: str,
        content: bytes,
        content_type: str = "application/octet-stream",
    ) -> str:
        """Persist raw bytes under key and return canonical storage reference."""

    @abstractmethod
    async def read_file(self, key: str) -> bytes:
        """Read raw bytes from key. Raises FileNotFoundError when missing."""

    @abstractmethod
    async def delete_file(self, key: str) -> bool:
        """Delete file at key. Returns True if deleted, False if missing."""

    @abstractmethod
    async def exists(self, key: str) -> bool:
        """Return True if key exists in storage."""

    @abstractmethod
    def get_public_url(self, key: str) -> str:
        """Return URL/path reference for retrieving the stored object."""


class LocalStorageProvider(StorageProvider):
    """Filesystem-backed storage provider with strict root-confinement."""

    def __init__(self, base_dir: Optional[str] = None):
        root = Path(base_dir or settings.STORAGE_PATH).resolve()
        root.mkdir(parents=True, exist_ok=True)
        self.base_dir = root

    def _resolve_path(self, key: str) -> Path:
        safe_key = _sanitize_key(key)
        candidate = (self.base_dir / safe_key).resolve()
        if not candidate.is_relative_to(self.base_dir):
            raise ValueError(f"Storage key escapes base directory: {key!r}")
        return candidate

    async def save_file(
        self,
        key: str,
        content: bytes,
        content_type: str = "application/octet-stream",
    ) -> str:
        safe_key = _sanitize_key(key)
        target = self._resolve_path(safe_key)

        def _write() -> None:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)

        await asyncio.to_thread(_write)
        return safe_key

    async def read_file(self, key: str) -> bytes:
        target = self._resolve_path(key)

        def _read() -> bytes:
            if not target.is_file():
                raise FileNotFoundError(f"Storage object not found: {key}")
            return target.read_bytes()

        return await asyncio.to_thread(_read)

    async def delete_file(self, key: str) -> bool:
        target = self._resolve_path(key)

        def _delete() -> bool:
            if target.is_file():
                target.unlink()
                return True
            return False

        return await asyncio.to_thread(_delete)

    async def exists(self, key: str) -> bool:
        target = self._resolve_path(key)
        return await asyncio.to_thread(target.is_file)

    def get_public_url(self, key: str) -> str:
        safe_key = _sanitize_key(key)
        return f"/storage/{safe_key}"


class S3StorageProvider(StorageProvider):
    """
    S3 / R2 / MinIO object storage provider powered by boto3.
    Automatically uses an in-memory sandbox store in non-production environments when no AWS
    credentials or custom endpoint are configured, and strictly enforces real S3 calls in production.
    """

    def __init__(
        self,
        bucket_name: Optional[str] = None,
        region: Optional[str] = None,
        endpoint_url: Optional[str] = None,
        access_key: Optional[str] = None,
        secret_key: Optional[str] = None,
        public_base_url: Optional[str] = None,
    ):
        self.bucket_name = (bucket_name or getattr(settings, "S3_BUCKET_NAME", "") or "").strip()
        if not self.bucket_name:
            raise ValueError("S3 bucket_name must be specified for S3StorageProvider.")

        self.region = region or getattr(settings, "S3_REGION", "us-east-1") or "us-east-1"
        self.endpoint_url = endpoint_url if endpoint_url is not None else getattr(settings, "S3_ENDPOINT_URL", None)
        self.access_key = access_key if access_key is not None else getattr(settings, "S3_ACCESS_KEY_ID", None)
        self.secret_key = secret_key if secret_key is not None else getattr(settings, "S3_SECRET_ACCESS_KEY", None)
        self.public_base_url = public_base_url or getattr(settings, "S3_PUBLIC_BASE_URL", None)
        self._client: Optional[Any] = None
        self._mock_store: Dict[str, bytes] = {}
        self._use_memory_fallback: Optional[bool] = None

    def _should_use_memory_fallback(self) -> bool:
        if self._use_memory_fallback is not None:
            return self._use_memory_fallback

        # Explicit endpoint or explicit keys always use real boto3
        if self.endpoint_url or (self.access_key and self.secret_key):
            self._use_memory_fallback = False
            return False

        # Never fall back in staging/production
        if settings.APP_ENV.lower() in ("production", "staging"):
            self._use_memory_fallback = False
            return False

        try:
            import boto3

            has_ambient_creds = boto3.Session().get_credentials() is not None
        except Exception:
            has_ambient_creds = False

        self._use_memory_fallback = not has_ambient_creds
        return self._use_memory_fallback

    def _get_client(self) -> Any:
        if self._client is None:
            import boto3
            from botocore.config import Config

            kwargs: dict[str, Any] = {
                "service_name": "s3",
                "region_name": self.region,
                "config": Config(signature_version="s3v4"),
            }
            if self.endpoint_url:
                kwargs["endpoint_url"] = self.endpoint_url
            if self.access_key and self.secret_key:
                kwargs["aws_access_key_id"] = self.access_key
                kwargs["aws_secret_access_key"] = self.secret_key
            self._client = boto3.client(**kwargs)
        return self._client

    async def save_file(
        self,
        key: str,
        content: bytes,
        content_type: str = "application/octet-stream",
    ) -> str:
        safe_key = _sanitize_key(key)
        if self._should_use_memory_fallback():
            self._mock_store[safe_key] = content
            return safe_key

        client = self._get_client()

        def _put() -> None:
            client.put_object(
                Bucket=self.bucket_name,
                Key=safe_key,
                Body=content,
                ContentType=content_type,
            )

        await asyncio.to_thread(_put)
        return safe_key

    async def read_file(self, key: str) -> bytes:
        safe_key = _sanitize_key(key)
        if self._should_use_memory_fallback():
            if safe_key not in self._mock_store:
                raise FileNotFoundError(f"S3 object not found: {safe_key}")
            return self._mock_store[safe_key]

        client = self._get_client()

        def _get() -> bytes:
            try:
                resp = client.get_object(Bucket=self.bucket_name, Key=safe_key)
                return resp["Body"].read()
            except Exception as exc:
                if hasattr(exc, "response") and exc.response.get("Error", {}).get("Code") in ("NoSuchKey", "404"):
                    raise FileNotFoundError(f"S3 object not found: {safe_key}") from exc
                raise

        return await asyncio.to_thread(_get)

    async def delete_file(self, key: str) -> bool:
        safe_key = _sanitize_key(key)
        if self._should_use_memory_fallback():
            return self._mock_store.pop(safe_key, None) is not None

        client = self._get_client()

        def _delete() -> bool:
            client.delete_object(Bucket=self.bucket_name, Key=safe_key)
            return True

        return await asyncio.to_thread(_delete)

    async def exists(self, key: str) -> bool:
        safe_key = _sanitize_key(key)
        if self._should_use_memory_fallback():
            return safe_key in self._mock_store

        client = self._get_client()

        def _head() -> bool:
            try:
                client.head_object(Bucket=self.bucket_name, Key=safe_key)
                return True
            except Exception:
                return False

        return await asyncio.to_thread(_head)

    def get_public_url(self, key: str) -> str:
        safe_key = _sanitize_key(key)
        if self.public_base_url:
            return f"{self.public_base_url.rstrip('/')}/{safe_key}"
        if self.endpoint_url:
            return f"{self.endpoint_url.rstrip('/')}/{self.bucket_name}/{safe_key}"
        return f"https://{self.bucket_name}.s3.{self.region}.amazonaws.com/{safe_key}"


def get_storage_provider() -> StorageProvider:
    """Return active StorageProvider configured via settings.STORAGE_TYPE."""
    storage_type = (getattr(settings, "STORAGE_TYPE", "local") or "local").lower().strip()
    if storage_type == "s3":
        return S3StorageProvider()
    return LocalStorageProvider(base_dir=settings.STORAGE_PATH)
