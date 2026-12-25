import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_active_trip_and_membership, get_current_user
from app.core.exceptions import AppError
from app.db.session import get_db
from app.models import Photo, PhotoFace, Trip, TripMember, User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.trip import TripCreateRequest, TripResponse, TripUpdateRequest

router = APIRouter(prefix="/trips", tags=["Trips"])


def _build_trip_response(
    db: Session,
    trip: Trip,
    my_role: str,
    user_id: uuid.UUID,
) -> TripResponse:
    member_count = db.scalar(
        select(func.count(TripMember.id)).where(
            TripMember.trip_id == trip.id,
            TripMember.status == "active",
        )
    ) or 0
    photo_count = db.scalar(
        select(func.count(Photo.id)).where(
            Photo.trip_id == trip.id,
            Photo.deleted_at.is_(None),
        )
    ) or 0
    my_album_count = db.scalar(
        select(func.count(func.distinct(PhotoFace.photo_id)))
        .join(Photo, Photo.id == PhotoFace.photo_id)
        .where(
            PhotoFace.trip_id == trip.id,
            PhotoFace.user_id == user_id,
            PhotoFace.match_status.in_(("auto_matched", "confirmed")),
            PhotoFace.hidden_by_user.is_(False),
            Photo.deleted_at.is_(None),
        )
    ) or 0

    return TripResponse(
        id=trip.id,
        owner_id=trip.owner_id,
        title=trip.title,
        destination=trip.destination,
        description=trip.description,
        start_date=trip.start_date,
        end_date=trip.end_date,
        cover_storage_key=trip.cover_storage_key,
        status=trip.status,
        allow_member_uploads=trip.allow_member_uploads,
        my_role=my_role,
        member_count=member_count,
        photo_count=photo_count,
        my_album_count=my_album_count,
        created_at=trip.created_at,
        updated_at=trip.updated_at,
    )


@router.post(
    "",
    response_model=TripResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new group trip",
)
def create_trip(
    payload: TripCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TripResponse:
    trip = Trip(
        owner_id=current_user.id,
        title=payload.title.strip(),
        destination=payload.destination.strip(),
        description=payload.description.strip() if payload.description else None,
        start_date=payload.start_date,
        end_date=payload.end_date,
        cover_storage_key=payload.cover_storage_key,
        allow_member_uploads=payload.allow_member_uploads,
        status="active",
    )
    db.add(trip)
    db.flush()

    owner_member = TripMember(
        trip_id=trip.id,
        user_id=current_user.id,
        role="owner",
        status="active",
    )
    db.add(owner_member)
    db.commit()
    db.refresh(trip)

    return _build_trip_response(db, trip, "owner", current_user.id)


@router.get(
    "",
    response_model=PaginatedResponse[TripResponse],
    summary="List trips the authenticated user belongs to",
)
def list_trips(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[TripResponse]:
    base_query = (
        select(Trip, TripMember.role)
        .join(TripMember, TripMember.trip_id == Trip.id)
        .where(
            TripMember.user_id == current_user.id,
            TripMember.status == "active",
            Trip.status != "deleted",
        )
    )
    total = db.scalar(select(func.count()).select_from(base_query.subquery())) or 0
    rows = db.execute(
        base_query.order_by(Trip.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items = [_build_trip_response(db, trip, role, current_user.id) for trip, role in rows]
    return PaginatedResponse(
        items=items,
        page=page,
        page_size=page_size,
        total=total,
        has_next=page * page_size < total,
    )


@router.get(
    "/{trip_id}",
    response_model=TripResponse,
    summary="Get trip details (members only)",
)
def get_trip(
    trip_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TripResponse:
    trip, membership = get_active_trip_and_membership(db, trip_id, current_user.id)
    return _build_trip_response(db, trip, membership.role, current_user.id)


@router.put(
    "/{trip_id}",
    response_model=TripResponse,
    summary="Update trip details (owner or admin only)",
)
def update_trip(
    trip_id: uuid.UUID,
    payload: TripUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TripResponse:
    trip, membership = get_active_trip_and_membership(
        db,
        trip_id,
        current_user.id,
        allowed_roles=("owner", "admin"),
    )

    update_data = payload.model_dump(exclude_unset=True)
    new_start = update_data.get("start_date", trip.start_date)
    new_end = update_data.get("end_date", trip.end_date)
    if new_start and new_end and new_end < new_start:
        raise AppError(
            code="INVALID_DATE_RANGE",
            message="end_date must be on or after start_date.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    for key, value in update_data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(trip, key, value)

    db.commit()
    db.refresh(trip)
    return _build_trip_response(db, trip, membership.role, current_user.id)


@router.delete(
    "/{trip_id}",
    response_model=MessageResponse,
    summary="Soft-delete a trip (owner only)",
)
def delete_trip(
    trip_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    trip, _ = get_active_trip_and_membership(
        db,
        trip_id,
        current_user.id,
        allowed_roles=("owner",),
    )
    trip.status = "deleted"
    db.commit()
    return MessageResponse(message="Trip deleted successfully.")
