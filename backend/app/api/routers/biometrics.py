import math
import uuid

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.security import hash_token
from app.db.base import utc_now
from app.db.session import get_db
from app.models import ConsentRecord, FaceEmbedding, PhotoFace, ProcessingJob, User
from app.schemas.biometric import (
    DeleteFaceDataResponse,
    FaceEnrollmentResponse,
    RegisterFaceRequest,
)

router = APIRouter(prefix="/members", tags=["Face Registration & Biometrics"])


def _normalize_vector(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(v * v for v in vec))
    if norm == 0.0:
        raise AppError(
            code="INVALID_EMBEDDING",
            message="Embedding vector cannot be all zeros.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    return [round(v / norm, 6) for v in vec]


@router.post(
    "/register-face",
    response_model=FaceEnrollmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Voluntarily register face enrollment metadata with explicit biometric consent",
)
def register_face(
    payload: RegisterFaceRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FaceEnrollmentResponse:
    if not payload.consent_granted:
        raise AppError(
            code="CONSENT_REQUIRED",
            message="Explicit biometric processing consent is required before registering face data.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    settings = get_settings()
    if payload.embedding is not None:
        if len(payload.embedding) not in (128, 512):
            raise AppError(
                code="INVALID_EMBEDDING_DIMENSION",
                message="Embedding vector must have 128 or 512 dimensions.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        vector = _normalize_vector(payload.embedding)
    else:
        # Phase 3 placeholder until Phase 4 InsightFace AI worker generates real 512-D embeddings.
        vector = [0.0] * 512
        vector[0] = 1.0

    # Replace any existing active embedding cleanly inside the same transaction.
    db.execute(
        delete(FaceEmbedding).where(FaceEmbedding.user_id == current_user.id)
    )

    client_ip = request.client.host if request.client else "unknown"
    consent = ConsentRecord(
        user_id=current_user.id,
        consent_type="biometric_processing",
        policy_version=payload.policy_version,
        granted=True,
        source_ip_hash=hash_token(client_ip),
    )
    db.add(consent)

    embedding = FaceEmbedding(
        user_id=current_user.id,
        model_name=settings.FACE_MODEL_NAME,
        model_version=settings.FACE_MODEL_VERSION,
        sample_count=payload.sample_count,
        quality_score=payload.quality_score,
        embedding=vector,
        is_active=True,
        raw_selfies_deleted=payload.raw_selfies_deleted,
    )
    db.add(embedding)
    db.flush()

    job = ProcessingJob(
        user_id=current_user.id,
        job_type="enrollment",
        idempotency_key=f"enrollment:{current_user.id}:{embedding.id}",
        status="completed",
        completed_at=utc_now(),
    )
    db.add(job)
    db.commit()
    db.refresh(embedding)

    return FaceEnrollmentResponse(
        embedding_id=embedding.id,
        model_name=embedding.model_name,
        model_version=embedding.model_version,
        sample_count=embedding.sample_count,
        quality_score=embedding.quality_score,
        raw_selfies_deleted=embedding.raw_selfies_deleted,
        is_active=embedding.is_active,
        processing_job_id=job.id,
        enrolled_at=embedding.created_at,
    )


@router.delete(
    "/face-data",
    response_model=DeleteFaceDataResponse,
    summary="Permanently hard-delete biometric embeddings, revoke consent, and unlink auto-AI matches",
)
def delete_face_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DeleteFaceDataResponse:
    now = utc_now()

    # 1. Hard-delete all face embeddings belonging to the user.
    del_result = db.execute(
        delete(FaceEmbedding).where(FaceEmbedding.user_id == current_user.id)
    )
    embeddings_deleted = del_result.rowcount or 0

    # 2. Unlink auto-AI matched PhotoFace entries across all trips.
    unlink_result = db.execute(
        update(PhotoFace)
        .where(
            PhotoFace.user_id == current_user.id,
            PhotoFace.source == "auto_ai",
        )
        .values(
            user_id=None,
            match_confidence=None,
            match_status="unmatched",
        )
    )
    photo_links_unlinked = unlink_result.rowcount or 0

    # 3. Revoke active biometric processing consents (retaining immutable history).
    revoke_result = db.execute(
        update(ConsentRecord)
        .where(
            ConsentRecord.user_id == current_user.id,
            ConsentRecord.consent_type == "biometric_processing",
            ConsentRecord.revoked_at.is_(None),
        )
        .values(granted=False, revoked_at=now)
    )
    consents_revoked = revoke_result.rowcount or 0

    # 4. Log biometric purge job.
    purge_job = ProcessingJob(
        user_id=current_user.id,
        job_type="biometric_purge",
        idempotency_key=f"biometric_purge:{current_user.id}:{uuid.uuid4()}",
        status="completed",
        started_at=now,
        completed_at=now,
    )
    db.add(purge_job)
    db.commit()

    return DeleteFaceDataResponse(
        message="Biometric data permanently deleted and auto-AI photo links removed.",
        embeddings_deleted=embeddings_deleted,
        photo_links_unlinked=photo_links_unlinked,
        consents_revoked=consents_revoked,
        purge_job_id=purge_job.id,
    )
