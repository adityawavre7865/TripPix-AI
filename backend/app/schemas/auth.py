from datetime import datetime
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    terms_accepted: bool = Field(
        default=False,
        description="Must be true to register an account.",
    )


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ConsentSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    consent_type: str
    policy_version: str
    granted: bool
    granted_at: datetime
    revoked_at: datetime | None = None


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str
    avatar_storage_key: str | None = None
    is_active: bool
    created_at: datetime


class AuthMeResponse(UserResponse):
    face_enrolled: bool
    biometric_consent_active: bool
    consents: list[ConsentSummary] = []


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserResponse
