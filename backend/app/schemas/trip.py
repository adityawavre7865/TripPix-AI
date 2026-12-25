from datetime import date, datetime
from typing import Literal
import uuid

from pydantic import BaseModel, ConfigDict, Field, model_validator


class TripCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=140)
    destination: str = Field(min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=2000)
    start_date: date | None = None
    end_date: date | None = None
    cover_storage_key: str | None = Field(default=None, max_length=512)
    allow_member_uploads: bool = True

    @model_validator(mode="after")
    def validate_dates(self) -> "TripCreateRequest":
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date.")
        return self


class TripUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=140)
    destination: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=2000)
    start_date: date | None = None
    end_date: date | None = None
    cover_storage_key: str | None = Field(default=None, max_length=512)
    allow_member_uploads: bool | None = None
    status: Literal["active", "archived"] | None = None


class TripResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    title: str
    destination: str
    description: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    cover_storage_key: str | None = None
    status: str
    allow_member_uploads: bool
    my_role: str
    member_count: int = 0
    photo_count: int = 0
    my_album_count: int = 0
    created_at: datetime
    updated_at: datetime
