from datetime import datetime, timedelta, timezone
import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_active_trip_and_membership, get_current_user
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.security import generate_invite_token, generate_short_code, hash_token
from app.db.base import utc_now
from app.db.session import get_db
from app.models import FaceEmbedding, Invitation, Photo, PhotoFace, Trip, TripMember, User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.member import (
    InviteCreateRequest,
    InviteResponse,
    JoinTripRequest,
    JoinTripResponse,
    TripMemberResponse,
)

router = APIRouter(prefix="/trips", tags=["Members & Invitations"])


def _ensure_aware_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


@router.post(
    "/{trip_id}/invite",
    response_model=InviteResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate a trip invitation code and secure link (owner or admin only)",
)
def create_invitation(
    trip_id: uuid.UUID,
    payload: InviteCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InviteResponse:
    get_active_trip_and_membership(
        db,
        trip_id,
        current_user.id,
        allowed_roles=("owner", "admin"),
    )

    raw_token, token_hash = generate_invite_token()
    short_code = generate_short_code(8)
    while db.scalar(select(Invitation.id).where(Invitation.short_code == short_code)):
        short_code = generate_short_code(8)

    expires_at = utc_now() + timedelta(hours=payload.expires_in_hours)
    invitation = Invitation(
        trip_id=trip_id,
        created_by=current_user.id,
        token_hash=token_hash,
        short_code=short_code,
        default_role=payload.default_role,
        max_uses=payload.max_uses,
        expires_at=expires_at,
        is_revoked=False,
    )
    db.add(invitation)
    db.commit()
    db.refresh(invitation)

    settings = get_settings()
    return InviteResponse(
        invitation_id=invitation.id,
        trip_id=trip_id,
        short_code=invitation.short_code,
        invite_token=raw_token,
        invite_url=f"{settings.INVITE_BASE_URL.rstrip('/')}/{invitation.short_code}",
        default_role=invitation.default_role,
        max_uses=invitation.max_uses,
        expires_at=invitation.expires_at,
    )


@router.post(
    "/join",
    response_model=JoinTripResponse,
    summary="Join a trip using an invitation short code or token",
)
def join_trip(
    payload: JoinTripRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JoinTripResponse:
    invitation: Invitation | None = None
    if payload.token:
        invitation = db.scalar(
            select(Invitation).where(Invitation.token_hash == hash_token(payload.token.strip()))
        )
    elif payload.code:
        invitation = db.scalar(
            select(Invitation).where(Invitation.short_code == payload.code.strip().upper())
        )

    if invitation is None or invitation.is_revoked:
        raise AppError(
            code="INVITATION_INVALID",
            message="Invitation code or token is invalid or has been revoked.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    if _ensure_aware_utc(invitation.expires_at) < utc_now():
        raise AppError(
            code="INVITATION_EXPIRED",
            message="This invitation has expired.",
            status_code=status.HTTP_410_GONE,
        )

    trip = db.get(Trip, invitation.trip_id)
    if trip is None or trip.status == "deleted":
        raise AppError(
            code="TRIP_NOT_FOUND",
            message="The trip associated with this invitation no longer exists.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    existing_member = db.scalar(
        select(TripMember).where(
            TripMember.trip_id == trip.id,
            TripMember.user_id == current_user.id,
        )
    )
    if existing_member and existing_member.status == "active":
        return JoinTripResponse(
            trip_id=trip.id,
            trip_title=trip.title,
            role=existing_member.role,
            already_member=True,
        )

    if invitation.max_uses is not None and invitation.used_count >= invitation.max_uses:
        raise AppError(
            code="INVITATION_EXHAUSTED",
            message="This invitation has reached its maximum number of uses.",
            status_code=status.HTTP_409_CONFLICT,
        )

    if existing_member:
        existing_member.status = "active"
        existing_member.role = invitation.default_role
        existing_member.left_at = None
        existing_member.joined_at = utc_now()
        assigned_role = existing_member.role
    else:
        member = TripMember(
            trip_id=trip.id,
            user_id=current_user.id,
            role=invitation.default_role,
            status="active",
        )
        db.add(member)
        assigned_role = member.role

    invitation.used_count += 1
    db.commit()

    return JoinTripResponse(
        trip_id=trip.id,
        trip_title=trip.title,
        role=assigned_role,
        already_member=False,
    )


@router.get(
    "/{trip_id}/members",
    response_model=PaginatedResponse[TripMemberResponse],
    summary="List active members of a trip (members only)",
)
def list_members(
    trip_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedResponse[TripMemberResponse]:
    get_active_trip_and_membership(db, trip_id, current_user.id)

    base_query = (
        select(TripMember, User)
        .join(User, User.id == TripMember.user_id)
        .where(
            TripMember.trip_id == trip_id,
            TripMember.status == "active",
        )
    )
    total = db.scalar(select(func.count()).select_from(base_query.subquery())) or 0
    rows = db.execute(
        base_query.order_by(TripMember.joined_at.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    items: list[TripMemberResponse] = []
    for member, user in rows:
        enrolled = db.scalar(
            select(FaceEmbedding.id).where(
                FaceEmbedding.user_id == user.id,
                FaceEmbedding.is_active.is_(True),
            )
        ) is not None
        album_count = db.scalar(
            select(func.count(func.distinct(PhotoFace.photo_id)))
            .join(Photo, Photo.id == PhotoFace.photo_id)
            .where(
                PhotoFace.trip_id == trip_id,
                PhotoFace.user_id == user.id,
                PhotoFace.match_status.in_(("auto_matched", "confirmed")),
                PhotoFace.hidden_by_user.is_(False),
                Photo.deleted_at.is_(None),
            )
        ) or 0
        items.append(
            TripMemberResponse(
                user_id=user.id,
                full_name=user.full_name,
                email=user.email,
                role=member.role,
                status=member.status,
                face_enrolled=enrolled,
                auto_album_enabled=member.auto_album_enabled,
                photos_in_album=album_count,
                joined_at=member.joined_at,
            )
        )

    return PaginatedResponse(
        items=items,
        page=page,
        page_size=page_size,
        total=total,
        has_next=page * page_size < total,
    )


@router.delete(
    "/{trip_id}/members/{user_id}",
    response_model=MessageResponse,
    summary="Remove a member from a trip (owner/admin, or self to leave)",
)
def remove_member(
    trip_id: uuid.UUID,
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    _, actor_membership = get_active_trip_and_membership(db, trip_id, current_user.id)

    is_self = user_id == current_user.id
    if not is_self and actor_membership.role not in ("owner", "admin"):
        raise AppError(
            code="INSUFFICIENT_ROLE",
            message="Only trip owners or admins can remove other members.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    target_membership = db.scalar(
        select(TripMember).where(
            TripMember.trip_id == trip_id,
            TripMember.user_id == user_id,
            TripMember.status == "active",
        )
    )
    if target_membership is None:
        raise AppError(
            code="MEMBER_NOT_FOUND",
            message="Active member not found in this trip.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    if target_membership.role == "owner":
        raise AppError(
            code="CANNOT_REMOVE_OWNER",
            message="Trip owner cannot be removed. Delete the trip or transfer ownership first.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    if actor_membership.role == "admin" and target_membership.role == "admin" and not is_self:
        raise AppError(
            code="INSUFFICIENT_ROLE",
            message="Only the trip owner can remove another admin.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    target_membership.status = "left" if is_self else "removed"
    target_membership.left_at = utc_now()
    db.commit()

    return MessageResponse(
        message="You have left the trip." if is_self else "Member removed from trip."
    )
