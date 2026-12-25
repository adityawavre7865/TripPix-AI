from fastapi import APIRouter, Depends, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.security import create_access_token, hash_password, hash_token, verify_password
from app.db.session import get_db
from app.models import ConsentRecord, FaceEmbedding, User
from app.schemas.auth import (
    AuthMeResponse,
    ConsentSummary,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account",
)
def register(
    payload: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    if not payload.terms_accepted:
        raise AppError(
            code="TERMS_REQUIRED",
            message="You must accept the Terms of Service and Privacy Policy to register.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    normalized_email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise AppError(
            code="EMAIL_ALREADY_REGISTERED",
            message="An account with this email already exists.",
            status_code=status.HTTP_409_CONFLICT,
        )

    settings = get_settings()
    user = User(
        email=normalized_email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    db.add(user)
    db.flush()

    client_ip = request.client.host if request.client else "unknown"
    ip_hash = hash_token(client_ip)
    db.add(
        ConsentRecord(
            user_id=user.id,
            consent_type="terms_of_service",
            policy_version=settings.BIOMETRIC_POLICY_VERSION,
            granted=True,
            source_ip_hash=ip_hash,
        )
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=str(user.id))
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        user=UserResponse.model_validate(user),
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate user and return JWT access token",
)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized_email))
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise AppError(
            code="INVALID_CREDENTIALS",
            message="Incorrect email or password.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    settings = get_settings()
    token = create_access_token(subject=str(user.id))
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        user=UserResponse.model_validate(user),
    )


@router.get(
    "/me",
    response_model=AuthMeResponse,
    summary="Get the currently authenticated user's profile and consent status",
)
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AuthMeResponse:
    active_embedding = db.scalar(
        select(FaceEmbedding.id).where(
            FaceEmbedding.user_id == current_user.id,
            FaceEmbedding.is_active.is_(True),
        )
    )
    consents = list(
        db.scalars(
            select(ConsentRecord)
            .where(ConsentRecord.user_id == current_user.id)
            .order_by(ConsentRecord.granted_at.desc())
        ).all()
    )
    biometric_consent_active = any(
        c.consent_type == "biometric_processing" and c.granted and c.revoked_at is None
        for c in consents
    )

    return AuthMeResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        avatar_storage_key=current_user.avatar_storage_key,
        is_active=current_user.is_active,
        created_at=current_user.created_at,
        face_enrolled=active_embedding is not None,
        biometric_consent_active=biometric_consent_active,
        consents=[ConsentSummary.model_validate(c) for c in consents],
    )
