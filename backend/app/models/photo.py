from datetime import datetime
import uuid

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin, utc_now


class Photo(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Stores image references and metadata only — never raw image binaries."""

    __tablename__ = "photos"
    __table_args__ = (
        CheckConstraint(
            "processing_status IN ('pending_upload', 'uploaded', 'processing_io', 'processing_ai', 'completed', 'failed')",
            name="ck_photos_processing_status",
        ),
        CheckConstraint("file_size_bytes > 0", name="ck_photos_file_size"),
        Index("ix_photos_trip_created", "trip_id", "created_at"),
        Index("ix_photos_trip_status", "trip_id", "processing_status"),
        Index("ix_photos_trip_sha256", "trip_id", "sha256_hash"),
    )

    trip_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("trips.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    uploader_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    original_storage_key: Mapped[str] = mapped_column(String(512), unique=True, nullable=False)
    preview_storage_key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    thumb_storage_key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(64), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    captured_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    processing_status: Mapped[str] = mapped_column(
        String(32),
        default="uploaded",
        nullable=False,
    )
    face_count: Mapped[int] = mapped_column(SmallInteger, default=0, nullable=False)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    trip = relationship("Trip", back_populates="photos")
    uploader = relationship("User", back_populates="uploaded_photos")
    faces = relationship("PhotoFace", back_populates="photo", cascade="all, delete-orphan")
    processing_jobs = relationship("ProcessingJob", back_populates="photo", cascade="all, delete-orphan")


class PhotoFace(UUIDPrimaryKeyMixin, Base):
    """Many-to-many link between Photos and recognized Users (personal albums).

    One photo containing five recognized participants produces five PhotoFace rows,
    allowing the single stored photograph to appear in all five personal albums.
    Unmatched faces are stored with user_id = NULL.
    """

    __tablename__ = "photo_faces"
    __table_args__ = (
        UniqueConstraint("photo_id", "user_id", name="uq_photo_faces_photo_user"),
        CheckConstraint(
            "match_status IN ('unmatched', 'ambiguous', 'auto_matched', 'confirmed', 'rejected')",
            name="ck_photo_faces_match_status",
        ),
        CheckConstraint(
            "source IN ('auto_ai', 'manual')",
            name="ck_photo_faces_source",
        ),
        Index("ix_photo_faces_trip_user_status", "trip_id", "user_id", "match_status"),
        Index("ix_photo_faces_user_id", "user_id"),
    )

    photo_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("photos.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    trip_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("trips.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    bbox: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    det_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    quality_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    match_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    match_status: Mapped[str] = mapped_column(String(24), default="unmatched", nullable=False)
    source: Mapped[str] = mapped_column(String(24), default="auto_ai", nullable=False)
    hidden_by_user: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    # Relationships
    photo = relationship("Photo", back_populates="faces")
    trip = relationship("Trip", back_populates="photo_faces")
    user = relationship("User", back_populates="photo_faces")
