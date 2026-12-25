from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class User(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "users"

    email: Mapped[str] = mapped_column(String(320), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    avatar_storage_key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Relationships
    owned_trips = relationship("Trip", back_populates="owner")
    memberships = relationship(
        "TripMember",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    uploaded_photos = relationship("Photo", back_populates="uploader")
    face_embeddings = relationship(
        "FaceEmbedding",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    photo_faces = relationship("PhotoFace", back_populates="user")
    consent_records = relationship(
        "ConsentRecord",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    processing_jobs = relationship("ProcessingJob", back_populates="user")
