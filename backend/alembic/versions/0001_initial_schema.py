"""Initial TripPix AI Phase 3 schema (9 core entities)

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-25 14:40:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. users
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("avatar_storage_key", sa.String(length=512), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    # 2. trips
    op.create_table(
        "trips",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("owner_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("title", sa.String(length=140), nullable=False),
        sa.Column("destination", sa.String(length=160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("cover_storage_key", sa.String(length=512), nullable=True),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="active"),
        sa.Column("allow_member_uploads", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("end_date IS NULL OR start_date IS NULL OR end_date >= start_date", name="ck_trips_date_range"),
        sa.CheckConstraint("status IN ('active', 'archived', 'deleted')", name="ck_trips_status"),
    )
    op.create_index("ix_trips_owner_id", "trips", ["owner_id"])
    op.create_index("ix_trips_status", "trips", ["status"])

    # 3. trip_members
    op.create_table(
        "trip_members",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("trip_id", sa.Uuid(as_uuid=True), sa.ForeignKey("trips.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(length=24), nullable=False, server_default="member"),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="active"),
        sa.Column("auto_album_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("joined_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("left_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("trip_id", "user_id", name="uq_trip_members_trip_user"),
        sa.CheckConstraint("role IN ('owner', 'admin', 'photographer', 'member')", name="ck_trip_members_role"),
        sa.CheckConstraint("status IN ('active', 'left', 'removed')", name="ck_trip_members_status"),
    )
    op.create_index("ix_trip_members_trip_id", "trip_members", ["trip_id"])
    op.create_index("ix_trip_members_user_id", "trip_members", ["user_id"])
    op.create_index("ix_trip_members_user_status", "trip_members", ["user_id", "status"])

    # 4. invitations
    op.create_table(
        "invitations",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("trip_id", sa.Uuid(as_uuid=True), sa.ForeignKey("trips.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_by", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("short_code", sa.String(length=16), nullable=False),
        sa.Column("default_role", sa.String(length=24), nullable=False, server_default="member"),
        sa.Column("max_uses", sa.Integer(), nullable=True),
        sa.Column("used_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_revoked", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("default_role IN ('member', 'photographer')", name="ck_invitations_default_role"),
        sa.CheckConstraint("max_uses IS NULL OR max_uses >= 1", name="ck_invitations_max_uses"),
        sa.CheckConstraint("used_count >= 0", name="ck_invitations_used_count"),
    )
    op.create_index("ix_invitations_trip_id", "invitations", ["trip_id"])
    op.create_index("ix_invitations_token_hash", "invitations", ["token_hash"], unique=True)
    op.create_index("ix_invitations_short_code", "invitations", ["short_code"], unique=True)
    op.create_index("ix_invitations_trip_revoked", "invitations", ["trip_id", "is_revoked"])

    # 5. photos (image metadata and storage references ONLY — no binaries)
    op.create_table(
        "photos",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("trip_id", sa.Uuid(as_uuid=True), sa.ForeignKey("trips.id", ondelete="CASCADE"), nullable=False),
        sa.Column("uploader_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("original_storage_key", sa.String(length=512), nullable=False),
        sa.Column("preview_storage_key", sa.String(length=512), nullable=True),
        sa.Column("thumb_storage_key", sa.String(length=512), nullable=True),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("mime_type", sa.String(length=64), nullable=False),
        sa.Column("file_size_bytes", sa.BigInteger(), nullable=False),
        sa.Column("sha256_hash", sa.String(length=64), nullable=False),
        sa.Column("width", sa.Integer(), nullable=True),
        sa.Column("height", sa.Integer(), nullable=True),
        sa.Column("captured_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("processing_status", sa.String(length=32), nullable=False, server_default="uploaded"),
        sa.Column("face_count", sa.SmallInteger(), nullable=False, server_default="0"),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("original_storage_key", name="uq_photos_original_storage_key"),
        sa.CheckConstraint(
            "processing_status IN ('pending_upload', 'uploaded', 'processing_io', 'processing_ai', 'completed', 'failed')",
            name="ck_photos_processing_status",
        ),
        sa.CheckConstraint("file_size_bytes > 0", name="ck_photos_file_size"),
    )
    op.create_index("ix_photos_trip_id", "photos", ["trip_id"])
    op.create_index("ix_photos_uploader_id", "photos", ["uploader_id"])
    op.create_index("ix_photos_trip_created", "photos", ["trip_id", "created_at"])
    op.create_index("ix_photos_trip_status", "photos", ["trip_id", "processing_status"])
    op.create_index("ix_photos_trip_sha256", "photos", ["trip_id", "sha256_hash"])

    # 6. face_embeddings
    op.create_table(
        "face_embeddings",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("model_name", sa.String(length=64), nullable=False),
        sa.Column("model_version", sa.String(length=64), nullable=False),
        sa.Column("sample_count", sa.SmallInteger(), nullable=False, server_default="1"),
        sa.Column("quality_score", sa.Float(), nullable=True),
        sa.Column("embedding", sa.JSON(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("raw_selfies_deleted", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("sample_count >= 1", name="ck_face_embeddings_sample_count"),
    )
    op.create_index("ix_face_embeddings_user_id", "face_embeddings", ["user_id"])
    op.create_index("ix_face_embeddings_user_active", "face_embeddings", ["user_id", "is_active"])

    # 7. photo_faces (many-to-many between photos and users)
    op.create_table(
        "photo_faces",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("photo_id", sa.Uuid(as_uuid=True), sa.ForeignKey("photos.id", ondelete="CASCADE"), nullable=False),
        sa.Column("trip_id", sa.Uuid(as_uuid=True), sa.ForeignKey("trips.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("bbox", sa.JSON(), nullable=True),
        sa.Column("det_score", sa.Float(), nullable=True),
        sa.Column("quality_score", sa.Float(), nullable=True),
        sa.Column("match_confidence", sa.Float(), nullable=True),
        sa.Column("match_status", sa.String(length=24), nullable=False, server_default="unmatched"),
        sa.Column("source", sa.String(length=24), nullable=False, server_default="auto_ai"),
        sa.Column("hidden_by_user", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("photo_id", "user_id", name="uq_photo_faces_photo_user"),
        sa.CheckConstraint(
            "match_status IN ('unmatched', 'ambiguous', 'auto_matched', 'confirmed', 'rejected')",
            name="ck_photo_faces_match_status",
        ),
        sa.CheckConstraint("source IN ('auto_ai', 'manual')", name="ck_photo_faces_source"),
    )
    op.create_index("ix_photo_faces_photo_id", "photo_faces", ["photo_id"])
    op.create_index("ix_photo_faces_trip_id", "photo_faces", ["trip_id"])
    op.create_index("ix_photo_faces_user_id", "photo_faces", ["user_id"])
    op.create_index("ix_photo_faces_trip_user_status", "photo_faces", ["trip_id", "user_id", "match_status"])

    # 8. processing_jobs
    op.create_table(
        "processing_jobs",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("photo_id", sa.Uuid(as_uuid=True), sa.ForeignKey("photos.id", ondelete="CASCADE"), nullable=True),
        sa.Column("trip_id", sa.Uuid(as_uuid=True), sa.ForeignKey("trips.id", ondelete="CASCADE"), nullable=True),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("job_type", sa.String(length=32), nullable=False),
        sa.Column("idempotency_key", sa.String(length=160), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="queued"),
        sa.Column("attempts", sa.SmallInteger(), nullable=False, server_default="0"),
        sa.Column("duration_ms", sa.Integer(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("idempotency_key", name="uq_processing_jobs_idempotency_key"),
        sa.CheckConstraint(
            "job_type IN ('photo_io', 'photo_ai', 'enrollment', 'trip_backfill', 'biometric_purge')",
            name="ck_processing_jobs_type",
        ),
        sa.CheckConstraint("status IN ('queued', 'running', 'completed', 'failed')", name="ck_processing_jobs_status"),
    )
    op.create_index("ix_processing_jobs_photo_id", "processing_jobs", ["photo_id"])
    op.create_index("ix_processing_jobs_trip_id", "processing_jobs", ["trip_id"])
    op.create_index("ix_processing_jobs_user_id", "processing_jobs", ["user_id"])
    op.create_index("ix_processing_jobs_trip_status", "processing_jobs", ["trip_id", "status"])

    # 9. consent_records
    op.create_table(
        "consent_records",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("consent_type", sa.String(length=64), nullable=False),
        sa.Column("policy_version", sa.String(length=32), nullable=False),
        sa.Column("granted", sa.Boolean(), nullable=False),
        sa.Column("granted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("source_ip_hash", sa.String(length=64), nullable=True),
        sa.CheckConstraint(
            "consent_type IN ('biometric_processing', 'photo_cloud_storage', 'terms_of_service')",
            name="ck_consent_records_type",
        ),
    )
    op.create_index("ix_consent_records_user_id", "consent_records", ["user_id"])
    op.create_index("ix_consent_records_user_type", "consent_records", ["user_id", "consent_type", "granted_at"])


def downgrade() -> None:
    op.drop_table("consent_records")
    op.drop_table("processing_jobs")
    op.drop_table("photo_faces")
    op.drop_table("face_embeddings")
    op.drop_table("photos")
    op.drop_table("invitations")
    op.drop_table("trip_members")
    op.drop_table("trips")
    op.drop_table("users")
