from datetime import datetime
import uuid

from pydantic import BaseModel, Field


class RegisterFaceRequest(BaseModel):
    consent_granted: bool = Field(
        ...,
        description="Explicit biometric processing consent is strictly required.",
    )
    policy_version: str = Field(default="2026-12-v1", max_length=32)
    sample_count: int = Field(default=3, ge=1, le=5)
    quality_score: float | None = Field(default=None, ge=0.0, le=1.0)
    raw_selfies_deleted: bool = True
    embedding: list[float] | None = Field(
        default=None,
        description="Optional normalized embedding vector (Phase 4 AI workers compute this automatically).",
    )


class FaceEnrollmentResponse(BaseModel):
    embedding_id: uuid.UUID
    model_name: str
    model_version: str
    sample_count: int
    quality_score: float | None = None
    raw_selfies_deleted: bool
    is_active: bool
    processing_job_id: uuid.UUID | None = None
    enrolled_at: datetime
    # Note: raw embedding vector is intentionally NEVER returned via API.


class DeleteFaceDataResponse(BaseModel):
    message: str
    embeddings_deleted: int
    photo_links_unlinked: int
    consents_revoked: int
    purge_job_id: uuid.UUID
