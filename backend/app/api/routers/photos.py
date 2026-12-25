import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_active_trip_and_membership, get_current_user
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.db.base import utc_now
from app.db.session import get_db
from app.models import Photo, PhotoFace, ProcessingJob, Trip, TripMember, User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.photo import PhotoFaceSummary, PhotoResponse, PhotoUploadRequest

router = APIRouter(tags=["Photos & Personal Albums"])


def _serialize_photo(
    photo: Photo,
    duplicate: bool = False,
    processing_job_id: uuid.UUID | None = None,
) -> PhotoResponse:
    faces = [
        PhotoFaceSummary.model_validate(f)
        for f in photo.faces
    ]
    return PhotoResponse(
        id=photo.id,
        trip_id=photo.trip_id,
        uploader_id=photo.uploader_id,
        original_storage_key=photo.original_storage_key,
        preview_storage_key=photo.preview_storage_key,
        thumb_storage_key=photo.thumb_storage_key,
        original_filename=photo.original_filename,
        mime_type=photo.mime_type,
        file_size_bytes=photo.file_size_bytes,
        sha256_hash=photo.sha256_hash,
        width=photo.width,
        height=photo.height,
        captured_at=photo.captured_at,
        processing_status=photo.processing_status,
        face_count=photo.face_count,
        duplicate=duplicate,
        processing_job_id=processing_job_id,
        faces=faces,
        created_at=photo.created_at,
    )


@router.post(
    "/trips/{trip_id}/upload",
    response_model=PhotoResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register an uploaded photograph reference & metadata in PostgreSQL",
)
def upload_photo_metadata(
    trip_id: uuid.UUID,
    payload: PhotoUploadRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PhotoResponse:
    trip, membership = get_active_trip_and_membership(db, trip_id, current_user.id)

    if not trip.allow_member_uploads and membership.role not in ("owner", "admin", "photographer"):
        raise AppError(
            code="UPLOAD_NOT_ALLOWED",
            message="Only trip owners, admins, or photographers can upload to this trip.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    settings = get_settings()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if payload.file_size_bytes > max_bytes:
        raise AppError(
            code="FILE_TOO_LARGE",
            message=f"Maximum allowed file size is {settings.MAX_UPLOAD_SIZE_MB} MB.",
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
        )

    normalized_hash = payload.sha256_hash.lower()
    existing_photo = db.scalar(
        select(Photo).where(
            Photo.trip_id == trip_id,
            Photo.sha256_hash == normalized_hash,
            Photo.deleted_at.is_(None),
        )
    )
    if existing_photo is not None:
        return _serialize_photo(existing_photo, duplicate=True)

    photo = Photo(
        trip_id=trip_id,
        uploader_id=current_user.id,
        original_storage_key=payload.storage_key.strip(),
        preview_storage_key=payload.preview_storage_key,
        thumb_storage_key=payload.thumb_storage_key,
        original_filename=payload.original_filename.strip(),
        mime_type=payload.mime_type,
        file_size_bytes=payload.file_size_bytes,
        sha256_hash=normalized_hash,
        width=payload.width,
        height=payload.height,
        captured_at=payload.captured_at,
        processing_status="uploaded",
        face_count=0,
    )
    db.add(photo)
    db.flush()

    job = ProcessingJob(
        photo_id=photo.id,
        trip_id=trip_id,
        user_id=current_user.id,
        job_type="photo_ai",
        idempotency_key=f"photo_ai:{photo.id}:v1",
        status="queued",
    )
    db.add(job)
    db.commit()
    db.refresh(photo)
    db.refresh(job)

    return _serialize_photo(photo, duplicate=False, processing_job_id=job.id)


@router.get(
    "/trips/{trip_id}/photos",
    response_model=PaginatedResponse[PhotoResponse],
    summary="List all photographs in a trip (paginated, members only)",
)
def list_trip_photos(
    trip_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[PhotoResponse]:
    get_active_trip_and_membership(db, trip_id, current_user.id)

    base_query = select(Photo).where(
        Photo.trip_id == trip_id,
        Photo.deleted_at.is_(None),
    )
    total = db.scalar(select(func.count()).select_from(base_query.subquery())) or 0
    rows = list(
        db.scalars(
            base_query.order_by(Photo.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )

    return PaginatedResponse(
        items=[_serialize_photo(p) for p in rows],
        page=page,
        page_size=page_size,
        total=total,
        has_next=page * page_size < total,
    )


@router.get(
    "/trips/{trip_id}/my-album",
    response_model=PaginatedResponse[PhotoResponse],
    summary="List photographs assigned to the authenticated user's personal album in this trip",
)
def get_my_album(
    trip_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[PhotoResponse]:
    get_active_trip_and_membership(db, trip_id, current_user.id)

    base_query = (
        select(Photo)
        .join(PhotoFace, PhotoFace.photo_id == Photo.id)
        .where(
            Photo.trip_id == trip_id,
            Photo.deleted_at.is_(None),
            PhotoFace.user_id == current_user.id,
            PhotoFace.match_status.in_(("auto_matched", "confirmed")),
            PhotoFace.hidden_by_user.is_(False),
        )
        .distinct()
    )
    total = db.scalar(select(func.count()).select_from(base_query.subquery())) or 0
    rows = list(
        db.scalars(
            base_query.order_by(Photo.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
    )

    return PaginatedResponse(
        items=[_serialize_photo(p) for p in rows],
        page=page,
        page_size=page_size,
        total=total,
        has_next=page * page_size < total,
    )


@router.delete(
    "/photos/{photo_id}",
    response_model=MessageResponse,
    summary="Soft-delete a photograph (uploader, trip owner, or trip admin only)",
)
def delete_photo(
    photo_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    photo = db.get(Photo, photo_id)
    if photo is None or photo.deleted_at is not None:
        raise AppError(
            code="PHOTO_NOT_FOUND",
            message="Photograph not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    trip = db.get(Trip, photo.trip_id)
    if trip is None or trip.status == "deleted":
        raise AppError(
            code="PHOTO_NOT_FOUND",
            message="Photograph not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    membership = db.scalar(
        select(TripMember).where(
            TripMember.trip_id == photo.trip_id,
            TripMember.user_id == current_user.id,
            TripMember.status == "active",
        )
    )
    if membership is None:
        raise AppError(
            code="FORBIDDEN",
            message="You do not have access to this photograph.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    is_uploader = photo.uploader_id == current_user.id
    if not is_uploader and membership.role not in ("owner", "admin"):
        raise AppError(
            code="INSUFFICIENT_ROLE",
            message="Only the uploader, trip owner, or trip admin can delete this photograph.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    photo.deleted_at = utc_now()
    db.commit()
    return MessageResponse(message="Photograph deleted successfully.")
