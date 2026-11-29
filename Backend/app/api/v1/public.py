from __future__ import annotations
import io
from typing import Dict, Any, Optional
from pydantic import BaseModel, Field
from fastapi import (
    APIRouter,
    Request,
    Response,
    UploadFile,
    File,
    status,
)
from fastapi.responses import StreamingResponse

from app.api.deps import get_client_ip, get_client_user_agent
from app.core.exceptions import ValidationError
from app.schemas.common import APIResponse
from app.schemas.verification import (
    PublicVerificationResponse,
    FileVerificationResponse,
)
from app.services.verification_service import VerificationService

router = APIRouter(prefix="/public", tags=["Public Verification"])


class VerifyRequest(BaseModel):
    verification_code: Optional[str] = None
    code: Optional[str] = None
    certificate_id: Optional[str] = None


@router.post(
    "/verify",
    response_model=APIResponse[PublicVerificationResponse],
    summary="Publicly verify a certificate via POST body",
    description="Accepts verification_code or code in the JSON payload.",
)
async def public_verify_certificate_post(
    payload: VerifyRequest,
    request: Request,
):
    code = payload.verification_code or payload.code
    if not code:
        raise ValidationError(message="Either verification_code or code must be provided", code="MISSING_VERIFICATION_CODE")
    ip = get_client_ip(request)
    ua = get_client_user_agent(request)
    result = await VerificationService.verify_by_code(
        code=code,
        user_agent=ua,
        ip_address=ip,
    )
    return APIResponse.ok(result)


@router.get(
    "/verify/{verification_code}",
    response_model=APIResponse[PublicVerificationResponse],
    summary="Publicly verify a certificate by verification code",
    description="No authentication required. Returns privacy-safe certificate verification details.",
)
async def public_verify_certificate(
    verification_code: str,
    request: Request,
):
    ip = get_client_ip(request)
    ua = get_client_user_agent(request)
    result = await VerificationService.verify_by_code(
        code=verification_code,
        user_agent=ua,
        ip_address=ip,
    )
    return APIResponse.ok(result)


@router.post(
    "/verify-file",
    response_model=APIResponse[FileVerificationResponse],
    summary="Verify an uploaded certificate PDF file by cryptographic hash",
    description="Calculates SHA-256 of uploaded PDF and checks authentic matching certificate on platform.",
)
async def public_verify_certificate_file(
    request: Request,
    file: UploadFile = File(...),
):
    if not file.filename.lower().endswith(".pdf"):
        raise ValidationError(message="Only PDF files are supported for file verification", code="INVALID_FILE_TYPE")

    content = await file.read()
    if len(content) > 20 * 1024 * 1024:  # 20MB limit
        raise ValidationError(message="File size exceeds maximum limit of 20MB", code="FILE_TOO_LARGE")

    ip = get_client_ip(request)
    ua = get_client_user_agent(request)
    result = await VerificationService.verify_by_file(
        file_bytes=content,
        user_agent=ua,
        ip_address=ip,
    )
    return APIResponse.ok(result)


@router.get(
    "/certificates/{verification_code}/download",
    summary="Public download of certificate PDF",
    description="Allows public certificate download if public download is enabled or via a signed token URL.",
)
async def public_download_certificate(
    verification_code: str,
    token: Optional[str] = None,
):
    pdf_bytes, filename = await VerificationService.get_public_pdf_bytes(verification_code, token=token)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


class ContactInquiryRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=255)
    organization: Optional[str] = Field(None, max_length=150)
    subject: str = Field(..., min_length=2, max_length=180)
    message: str = Field(..., min_length=5, max_length=4000)


@router.post(
    "/contact",
    summary="Submit a public contact or enterprise sales inquiry",
)
async def submit_contact_inquiry(
    data: ContactInquiryRequest,
    request: Request,
):
    from datetime import datetime, timezone
    from app.core.database import DatabaseManager

    clean_email = data.email.strip().lower()
    if "@" not in clean_email or "." not in clean_email.split("@")[-1]:
        raise ValidationError(message="Please enter a valid email address", code="INVALID_EMAIL")

    doc = {
        "name": data.name.strip(),
        "email": clean_email,
        "organization": data.organization.strip() if data.organization else None,
        "subject": data.subject.strip(),
        "message": data.message.strip(),
        "ip_hash": None,
        "user_agent": get_client_user_agent(request),
        "status": "received",
        "created_at": datetime.now(timezone.utc),
    }
    res = await DatabaseManager.get_collection("contact_inquiries").insert_one(doc)
    return APIResponse.created({
        "submitted": True,
        "inquiry_id": str(res.inserted_id),
        "message": "Your message has been received. Our team will respond within 1 business day.",
    })
