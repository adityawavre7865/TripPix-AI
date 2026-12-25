from datetime import datetime
from typing import Literal
import uuid

from pydantic import BaseModel, ConfigDict, Field


ALLOWED_MIME_TYPES = Literal[
    "image/jpeg",
    "image/png",
    "image/heic",
    "image/heif",
    "image/webp",
]


class PhotoUploadRequest(BaseModel):
    """Registers photo metadata & storage reference only (no raw binary stored in PostgreSQL)."""

    original_filename: str = Field(min_length=1, max_length=255)
    storage_key: str = Field(
        min_length=5,
        max_length=512,
        description="Private object storage key (e.g., trips/{trip_id}/originals/{file}.jpg).",
    )
    preview_storage_key: str | None = Field(default=None, max_length=512)
    thumb_storage_key: str | None = Field(default=None, max_length=512)
    mime_type: ALLOWED_MIME_TYPES
    file_size_bytes: int = Field(gt=0, le=50 * 1024 * 1024)
    sha256_hash: str = Field(min_length=64, max_length=64, pattern=r"^[a-fA-F0-9]{64}$")
    width: int | None = Field(default=None, gt=0, le=20000)
    height: int | None = Field(default=None, gt=0, le=20000)
    captured_at: datetime | None = None


class PhotoFaceSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID | None = None
    match_confidence: float | None = None
    match_status: str
    source: str
    bbox: dict | None = None


class PhotoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    trip_id: uuid.UUID
    uploader_id: uuid.UUID
    original_storage_key: str
    preview_storage_key: str | None = None
    thumb_storage_key: str | None = None
    original_filename: str
    mime_type: str
    file_size_bytes: int
    sha256_hash: str
    width: int | None = None
    height: int | None = None
    captured_at: datetime | None = None
    processing_status: str
    face_count: int
    duplicate: bool = False
    processing_job_id: uuid.UUID | None = None
    faces: list[PhotoFaceSummary] = []
    created_at: datetime
