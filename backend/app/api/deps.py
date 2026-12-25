from collections.abc import Iterable
import uuid

from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models import Trip, TripMember, User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AppError(
            code="AUTHENTICATION_REQUIRED",
            message="Missing or invalid Authorization Bearer token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    try:
        payload = decode_access_token(credentials.credentials)
    except jwt.ExpiredSignatureError as exc:
        raise AppError(
            code="TOKEN_EXPIRED",
            message="Access token has expired. Please sign in again.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc
    except jwt.PyJWTError as exc:
        raise AppError(
            code="INVALID_TOKEN",
            message="Access token is invalid.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    sub = payload.get("sub")
    if not sub:
        raise AppError(
            code="INVALID_TOKEN",
            message="Access token is missing subject claim.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    try:
        user_id = uuid.UUID(str(sub))
    except ValueError as exc:
        raise AppError(
            code="INVALID_TOKEN",
            message="Access token subject is malformed.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise AppError(
            code="USER_NOT_FOUND",
            message="Authenticated user account is inactive or does not exist.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    return user


def get_active_trip_and_membership(
    db: Session,
    trip_id: uuid.UUID,
    user_id: uuid.UUID,
    allowed_roles: Iterable[str] | None = None,
) -> tuple[Trip, TripMember]:
    trip = db.get(Trip, trip_id)
    if trip is None or trip.status == "deleted":
        raise AppError(
            code="TRIP_NOT_FOUND",
            message="Trip not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    membership = db.scalar(
        select(TripMember).where(
            TripMember.trip_id == trip_id,
            TripMember.user_id == user_id,
            TripMember.status == "active",
        )
    )
    if membership is None:
        raise AppError(
            code="FORBIDDEN",
            message="You are not an active member of this trip.",
            status_code=status.HTTP_403_FORBIDDEN,
        )

    if allowed_roles is not None and membership.role not in set(allowed_roles):
        raise AppError(
            code="INSUFFICIENT_ROLE",
            message="You do not have permission to perform this action in this trip.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
    return trip, membership
