from datetime import datetime
from typing import Literal
import uuid

from pydantic import BaseModel, Field, model_validator


class InviteCreateRequest(BaseModel):
    default_role: Literal["member", "photographer"] = "member"
    expires_in_hours: int = Field(default=168, ge=1, le=720)
    max_uses: int | None = Field(default=None, ge=1, le=500)


class InviteResponse(BaseModel):
    invitation_id: uuid.UUID
    trip_id: uuid.UUID
    short_code: str
    invite_token: str
    invite_url: str
    default_role: str
    max_uses: int | None = None
    expires_at: datetime


class JoinTripRequest(BaseModel):
    code: str | None = Field(default=None, min_length=4, max_length=24)
    token: str | None = Field(default=None, min_length=16, max_length=128)

    @model_validator(mode="after")
    def require_code_or_token(self) -> "JoinTripRequest":
        if not self.code and not self.token:
            raise ValueError("Provide either an invitation 'code' or 'token'.")
        return self


class JoinTripResponse(BaseModel):
    trip_id: uuid.UUID
    trip_title: str
    role: str
    already_member: bool


class TripMemberResponse(BaseModel):
    user_id: uuid.UUID
    full_name: str
    email: str
    role: str
    status: str
    face_enrolled: bool
    auto_album_enabled: bool
    photos_in_album: int
    joined_at: datetime
