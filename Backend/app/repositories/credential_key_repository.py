from __future__ import annotations
import secrets
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from app.core.database import DatabaseManager
from app.repositories.user_repository import serialize_doc


class CredentialKeyRepository:
    COLLECTION_NAME = "credential_keys"

    @classmethod
    def _collection(cls):
        return DatabaseManager.get_collection(cls.COLLECTION_NAME)

    @classmethod
    async def create_key(
        cls,
        issuer_id: str,
        organization_id: str,
        algorithm: str,
        public_key_pem: str,
        encrypted_private_key: str,
        status: str = "active"
    ) -> Dict[str, Any]:
        now = datetime.now(timezone.utc)
        key_id = f"key_{algorithm.lower()}_{secrets.token_hex(6)}"
        doc = {
            "key_id": key_id,
            "issuer_id": issuer_id,
            "organization_id": str(organization_id),
            "algorithm": algorithm,
            "public_key": public_key_pem,
            "encrypted_private_key": encrypted_private_key,
            "status": status,
            "created_at": now,
            "activated_at": now,
            "retired_at": None
        }
        res = await cls._collection().insert_one(doc)
        doc["_id"] = res.inserted_id
        return serialize_doc(doc)

    @classmethod
    async def get_active_key(cls, issuer_id: str) -> Optional[Dict[str, Any]]:
        doc = await cls._collection().find_one({"issuer_id": issuer_id, "status": "active"})
        return serialize_doc(doc) if doc else None

    @classmethod
    async def get_key_by_id(cls, issuer_id: str, key_id: str) -> Optional[Dict[str, Any]]:
        doc = await cls._collection().find_one({"issuer_id": issuer_id, "key_id": key_id})
        if not doc:
            # Fallback search by key_id alone
            doc = await cls._collection().find_one({"key_id": key_id})
        return serialize_doc(doc) if doc else None

    @classmethod
    async def list_public_keys(cls, issuer_id: str) -> List[Dict[str, Any]]:
        """List public key history for issuer (excluding encrypted private keys)."""
        cursor = cls._collection().find(
            {"issuer_id": issuer_id},
            {"encrypted_private_key": 0}
        ).sort("created_at", -1)
        items = await cursor.to_list(length=50)
        return [serialize_doc(it) for it in items]

    @classmethod
    async def retire_active_keys(cls, issuer_id: str) -> None:
        now = datetime.now(timezone.utc)
        await cls._collection().update_many(
            {"issuer_id": issuer_id, "status": "active"},
            {"$set": {"status": "retired", "retired_at": now}}
        )

    @classmethod
    async def mark_key_compromised(cls, key_id: str) -> None:
        now = datetime.now(timezone.utc)
        await cls._collection().update_one(
            {"key_id": key_id},
            {"$set": {"status": "compromised", "retired_at": now}}
        )
