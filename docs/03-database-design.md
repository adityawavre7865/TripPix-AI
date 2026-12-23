# 03 — Database Design

## 1. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--o{ USER_CONSENTS : records
    USERS ||--o{ FACE_ENROLLMENTS : creates
    FACE_ENROLLMENTS ||--o{ FACE_EMBEDDINGS : generates
    USERS ||--o{ TRIPS : owns
    USERS ||--o{ TRIP_MEMBERS : joins
    TRIPS ||--o{ TRIP_MEMBERS : has
    TRIPS ||--o{ TRIP_INVITATIONS : issues
    USERS ||--o{ TRIP_INVITATIONS : creates
    TRIPS ||--o{ PHOTOS : contains
    USERS ||--o{ PHOTOS : uploads
    PHOTOS ||--o{ DETECTED_FACES : has
    USERS ||--o{ DETECTED_FACES : matched_to
    PHOTOS ||--o{ PHOTO_ALBUM_ENTRIES : assigned_to
    USERS ||--o{ PHOTO_ALBUM_ENTRIES : owns_album
    TRIPS ||--o{ PHOTO_ALBUM_ENTRIES : scopes
    PHOTOS ||--o{ MATCH_FEEDBACK : reported_on
    USERS ||--o{ MATCH_FEEDBACK : reports
    PHOTOS ||--o{ PROCESSING_JOBS : tracks
    USERS ||--o{ AUDIT_LOGS : triggers

    USERS {
        uuid id PK
        varchar firebase_uid UK
        varchar email UK
        varchar display_name
        varchar avatar_s3_key
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    USER_CONSENTS {
        uuid id PK
        uuid user_id FK
        varchar consent_type
        varchar policy_version
        boolean granted
        timestamptz granted_at
        timestamptz revoked_at
        varchar source_ip_hash
    }

    FACE_ENROLLMENTS {
        uuid id PK
        uuid user_id FK
        varchar status
        varchar model_name
        varchar model_version
        smallint sample_count
        float quality_score
        boolean raw_selfies_deleted
        timestamptz enrolled_at
        timestamptz updated_at
    }

    FACE_EMBEDDINGS {
        uuid id PK
        uuid enrollment_id FK
        uuid user_id FK
        varchar embedding_type
        varchar model_version
        vector_512 embedding
        boolean is_active
        timestamptz created_at
    }

    TRIPS {
        uuid id PK
        uuid owner_id FK
        varchar title
        text description
        date start_date
        date end_date
        uuid cover_photo_id FK
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }

    TRIP_MEMBERS {
        uuid id PK
        uuid trip_id FK
        uuid user_id FK
        varchar role
        varchar status
        boolean auto_album_enabled
        timestamptz joined_at
        timestamptz left_at
    }

    TRIP_INVITATIONS {
        uuid id PK
        uuid trip_id FK
        uuid created_by FK
        varchar token_hash UK
        varchar short_code UK
        varchar default_role
        integer max_uses
        integer used_count
        timestamptz expires_at
        boolean is_revoked
        timestamptz created_at
    }

    PHOTOS {
        uuid id PK
        uuid trip_id FK
        uuid uploader_id FK
        varchar original_s3_key UK
        varchar preview_s3_key
        varchar thumb_s3_key
        varchar original_filename
        varchar mime_type
        bigint file_size_bytes
        varchar sha256_hash
        integer width
        integer height
        timestamptz captured_at
        varchar processing_status
        smallint face_count
        text error_message
        timestamptz created_at
        timestamptz deleted_at
    }

    DETECTED_FACES {
        uuid id PK
        uuid photo_id FK
        uuid trip_id FK
        jsonb bbox
        float det_score
        float quality_score
        varchar model_version
        vector_512 embedding
        uuid matched_user_id FK
        float match_confidence
        varchar match_status
        timestamptz created_at
    }

    PHOTO_ALBUM_ENTRIES {
        uuid id PK
        uuid trip_id FK
        uuid photo_id FK
        uuid user_id FK
        uuid detected_face_id FK
        varchar source
        float confidence
        varchar status
        timestamptz created_at
    }

    MATCH_FEEDBACK {
        uuid id PK
        uuid photo_id FK
        uuid detected_face_id FK
        uuid trip_id FK
        uuid reporter_id FK
        uuid affected_user_id FK
        varchar feedback_type
        text note
        varchar resolution_status
        uuid resolved_by FK
        timestamptz created_at
        timestamptz resolved_at
    }

    PROCESSING_JOBS {
        uuid id PK
        uuid photo_id FK
        uuid trip_id FK
        uuid enrollment_id FK
        varchar job_type
        varchar celery_task_id
        varchar idempotency_key UK
        varchar status
        smallint attempts
        integer duration_ms
        text error_message
        timestamptz created_at
        timestamptz started_at
        timestamptz completed_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actor_user_id FK
        varchar event_type
        varchar target_type
        uuid target_id
        jsonb metadata
        timestamptz created_at
    }
```

> **Note:** `vector_512` represents PostgreSQL `pgvector` type `vector(512)` (L2-normalized ArcFace embeddings). Required extension: `CREATE EXTENSION IF NOT EXISTS vector;` and `pgcrypto` (for `gen_random_uuid()`).

---

## 2. Detailed Schema Definition

### 2.1 `users`
Stores local application profiles synced from Firebase Authentication.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK`, default `gen_random_uuid()` | Internal user ID |
| `firebase_uid` | `VARCHAR(128)` | `UNIQUE NOT NULL` | Firebase Authentication UID |
| `email` | `VARCHAR(320)` | `UNIQUE NOT NULL` | Primary email |
| `display_name` | `VARCHAR(120)` | `NOT NULL` | Display name shown in trips |
| `avatar_s3_key` | `VARCHAR(512)` | `NULL` | Optional non-biometric profile avatar |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` | Account active flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Last update timestamp |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete marker (anonymized PII) |

### 2.2 `user_consents`
Immutable versioned history of explicit user consents (never overwrite historical records; insert new state or set `revoked_at`).

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Consent record ID |
| `user_id` | `UUID` | `FK -> users.id ON DELETE CASCADE` | Consented user |
| `consent_type` | `VARCHAR(64)` | `NOT NULL` (`CHECK` in `biometric_processing`, `photo_cloud_storage`, `terms_of_service`) | Consent scope |
| `policy_version` | `VARCHAR(32)` | `NOT NULL` | e.g., `2026-12-v1` |
| `granted` | `BOOLEAN` | `NOT NULL` | Whether granted |
| `granted_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Grant timestamp |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | Revocation timestamp |
| `source_ip_hash` | `VARCHAR(64)` | `NULL` | SHA-256 salted hash of IP for audit without storing raw IP |

**Index:** `(user_id, consent_type, granted_at DESC)`

### 2.3 `face_enrollments`
Tracks each user's voluntary face enrollment metadata and status.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Enrollment ID |
| `user_id` | `UUID` | `FK -> users.id ON DELETE CASCADE` | Enrolled user |
| `status` | `VARCHAR(32)` | `NOT NULL` (`pending`, `processing`, `active`, `failed`, `deleted`) | Lifecycle state |
| `model_name` | `VARCHAR(64)` | `NOT NULL` | e.g., `arcface_r100` |
| `model_version` | `VARCHAR(64)` | `NOT NULL` | e.g., `insightface-buffalo_l-v1` |
| `sample_count` | `SMALLINT` | `NOT NULL DEFAULT 0` | Number of accepted selfie samples |
| `quality_score` | `REAL` | `NULL` | Aggregated enrollment quality `[0, 1]` |
| `raw_selfies_deleted` | `BOOLEAN` | `NOT NULL DEFAULT false` | Confirms source selfies purged from S3 |
| `enrolled_at` | `TIMESTAMPTZ` | `NULL` | Timestamp when enrollment became `active` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Last update |

**Unique Partial Index:** `UNIQUE (user_id) WHERE status = 'active'` (at most one active enrollment per user).

### 2.4 `face_embeddings`
Stores L2-normalized 512-D facial embedding vectors (`centroid` + optional per-selfie `sample` vectors for enrollment quality). Hard-deleted on biometric deletion request.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Embedding ID |
| `enrollment_id` | `UUID` | `FK -> face_enrollments.id ON DELETE CASCADE` | Parent enrollment |
| `user_id` | `UUID` | `FK -> users.id ON DELETE CASCADE` | Owner user (denormalized for fast trip-scoped joins) |
| `embedding_type` | `VARCHAR(24)` | `NOT NULL` (`centroid`, `sample`) | Prefer `centroid` for matching |
| `model_version` | `VARCHAR(64)` | `NOT NULL` | Must match `detected_faces.model_version` |
| `embedding` | `vector(512)` | `NOT NULL` | L2-normalized embedding |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT true` | Active matching flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Creation timestamp |

**Indexes:**
- `btree (user_id, is_active, model_version)`
- Optional `hnsw (embedding vector_cosine_ops)` if candidate sets grow large (note: trip-scoped matching uses exact scan over tens of vectors first).

### 2.5 `trips`
| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Trip ID |
| `owner_id` | `UUID` | `FK -> users.id` | Trip creator/owner |
| `title` | `VARCHAR(140)` | `NOT NULL` | Trip name |
| `description` | `TEXT` | `NULL` | Optional notes |
| `start_date` | `DATE` | `NULL` | Start date |
| `end_date` | `DATE` | `NULL` (`CHECK end_date >= start_date`) | End date |
| `cover_photo_id` | `UUID` | `FK -> photos.id ON DELETE SET NULL`, `NULL` | Optional cover photo |
| `status` | `VARCHAR(24)` | `NOT NULL DEFAULT 'active'` (`active`, `archived`, `deleted`) | Trip lifecycle |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Last update |

### 2.6 `trip_members`
| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Membership ID |
| `trip_id` | `UUID` | `FK -> trips.id ON DELETE CASCADE` | Trip |
| `user_id` | `UUID` | `FK -> users.id ON DELETE CASCADE` | Member |
| `role` | `VARCHAR(24)` | `NOT NULL` (`owner`, `admin`, `photographer`, `member`) | RBAC role |
| `status` | `VARCHAR(24)` | `NOT NULL DEFAULT 'active'` (`active`, `left`, `removed`) | Membership state |
| `auto_album_enabled` | `BOOLEAN` | `NOT NULL DEFAULT true` | Per-trip opt-in for automatic face matching |
| `joined_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Join timestamp |
| `left_at` | `TIMESTAMPTZ` | `NULL` | Exit timestamp |

**Unique Constraint:** `UNIQUE (trip_id, user_id)`

### 2.7 `trip_invitations`
| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Invitation ID |
| `trip_id` | `UUID` | `FK -> trips.id ON DELETE CASCADE` | Target trip |
| `created_by` | `UUID` | `FK -> users.id` | Creator (`owner`/`admin`) |
| `token_hash` | `VARCHAR(64)` | `UNIQUE NOT NULL` | `SHA-256` hash of opaque invite token (never store raw token) |
| `short_code` | `VARCHAR(16)` | `UNIQUE NOT NULL` | Short URL/QR-friendly code |
| `default_role` | `VARCHAR(24)` | `NOT NULL DEFAULT 'member'` (`photographer`, `member`) | Role assigned on accept |
| `max_uses` | `INTEGER` | `NULL` | Optional usage cap (`NULL` = unlimited until expiry) |
| `used_count` | `INTEGER` | `NOT NULL DEFAULT 0` | Accepted count |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | Expiration timestamp |
| `is_revoked` | `BOOLEAN` | `NOT NULL DEFAULT false` | Manual revocation flag |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Creation timestamp |

### 2.8 `photos`
| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Photo ID |
| `trip_id` | `UUID` | `FK -> trips.id ON DELETE CASCADE` | Parent trip |
| `uploader_id` | `UUID` | `FK -> users.id` | Photographer who uploaded |
| `original_s3_key` | `VARCHAR(512)` | `UNIQUE NOT NULL` | Private original image S3 key |
| `preview_s3_key` | `VARCHAR(512)` | `NULL` | 1280 px WebP preview key |
| `thumb_s3_key` | `VARCHAR(512)` | `NULL` | 300 px WebP thumbnail key |
| `original_filename` | `VARCHAR(255)` | `NULL` | Sanitized original filename |
| `mime_type` | `VARCHAR(64)` | `NOT NULL` | Validated MIME (`image/jpeg`, `image/png`, `image/heic`) |
| `file_size_bytes` | `BIGINT` | `NOT NULL` | File size in bytes |
| `sha256_hash` | `CHAR(64)` | `NOT NULL` | Content hash for exact deduplication |
| `width` | `INTEGER` | `NULL` | Oriented width (px) |
| `height` | `INTEGER` | `NULL` | Oriented height (px) |
| `captured_at` | `TIMESTAMPTZ` | `NULL` | EXIF capture time (fallback: `created_at`) |
| `processing_status` | `VARCHAR(32)` | `NOT NULL` (`pending_upload`, `uploaded`, `processing_io`, `processing_ai`, `completed`, `failed`) | Pipeline state |
| `face_count` | `SMALLINT` | `NOT NULL DEFAULT 0` | Detected faces count |
| `error_message` | `TEXT` | `NULL` | Last sanitized failure message |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Upload start time |
| `deleted_at` | `TIMESTAMPTZ` | `NULL` | Soft delete marker |

**Indexes:**
- `UNIQUE (trip_id, sha256_hash) WHERE deleted_at IS NULL` (dedupe within a trip)
- `btree (trip_id, captured_at DESC, id DESC) WHERE deleted_at IS NULL` (cursor pagination)
- `btree (trip_id, processing_status)`

### 2.9 `detected_faces`
Stores detected faces per photo plus their 512-D embeddings to enable fast **late-joiner backfill** without re-downloading images or re-running RetinaFace/ArcFace.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Detected face ID |
| `photo_id` | `UUID` | `FK -> photos.id ON DELETE CASCADE` | Parent photo |
| `trip_id` | `UUID` | `FK -> trips.id ON DELETE CASCADE` | Denormalized trip ID for fast backfill |
| `bbox` | `JSONB` | `NOT NULL` | `{x1, y1, x2, y2}` normalized `[0, 1]` relative to oriented image |
| `det_score` | `REAL` | `NOT NULL` | RetinaFace confidence `[0, 1]` |
| `quality_score` | `REAL` | `NOT NULL` | Composite blur/size/pose quality `[0, 1]` |
| `model_version` | `VARCHAR(64)` | `NOT NULL` | Model version used to compute `embedding` |
| `embedding` | `vector(512)` | `NULL` | L2-normalized embedding (NULL if quality too low) |
| `matched_user_id` | `UUID` | `FK -> users.id ON DELETE SET NULL`, `NULL` | Matched participant (NULL if unknown/unenrolled) |
| `match_confidence` | `REAL` | `NULL` | Cosine similarity score |
| `match_status` | `VARCHAR(24)` | `NOT NULL` (`unmatched`, `low_quality`, `ambiguous`, `auto_matched`, `confirmed`, `rejected`) | Matching state |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Detection time |

**Indexes:**
- `btree (photo_id)`
- `btree (trip_id, match_status, model_version)`
- `btree (matched_user_id) WHERE matched_user_id IS NOT NULL` (fast biometric deletion unlink)

### 2.10 `photo_album_entries`
Many-to-many assignment powering **personal albums** (1 photo with 5 recognized members = 5 rows referencing the single `photos` row).

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Entry ID |
| `trip_id` | `UUID` | `FK -> trips.id ON DELETE CASCADE` | Trip scope |
| `photo_id` | `UUID` | `FK -> photos.id ON DELETE CASCADE` | Photo |
| `user_id` | `UUID` | `FK -> users.id ON DELETE CASCADE` | Personal album owner |
| `detected_face_id` | `UUID` | `FK -> detected_faces.id ON DELETE SET NULL`, `NULL` | Source face (NULL for manual adds) |
| `source` | `VARCHAR(24)` | `NOT NULL` (`auto_ai`, `manual`) | How photo entered album |
| `confidence` | `REAL` | `NULL` | Match score at assignment time |
| `status` | `VARCHAR(24)` | `NOT NULL DEFAULT 'active'` (`active`, `rejected_by_user`, `hidden`) | Keeping `rejected_by_user` prevents re-matching jobs from re-adding a wrongly matched photo! |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Assignment timestamp |

**Constraints & Indexes:**
- `UNIQUE (photo_id, user_id)`
- `btree (user_id, trip_id, status, created_at DESC)` (fast personal album queries)

### 2.11 `match_feedback`
| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Feedback ID |
| `photo_id` | `UUID` | `FK -> photos.id ON DELETE CASCADE` | Photo |
| `detected_face_id` | `UUID` | `FK -> detected_faces.id ON DELETE SET NULL`, `NULL` | Specific face if known |
| `trip_id` | `UUID` | `FK -> trips.id ON DELETE CASCADE` | Trip scope |
| `reporter_id` | `UUID` | `FK -> users.id` | User submitting report |
| `affected_user_id` | `UUID` | `FK -> users.id ON DELETE SET NULL`, `NULL` | User wrongly assigned or missed |
| `feedback_type` | `VARCHAR(32)` | `NOT NULL` (`wrong_person`, `not_me`, `missed_me`) | Report category |
| `note` | `TEXT` | `NULL` | Optional short comment |
| `resolution_status` | `VARCHAR(24)` | `NOT NULL DEFAULT 'open'` (`open`, `accepted`, `dismissed`) | Review state |
| `resolved_by` | `UUID` | `FK -> users.id ON DELETE SET NULL`, `NULL` | Admin/reviewer |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Creation time |
| `resolved_at` | `TIMESTAMPTZ` | `NULL` | Resolution time |

### 2.12 `processing_jobs`
Tracks Celery jobs for observability, retries, and idempotency.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Job ID |
| `photo_id` | `UUID` | `FK -> photos.id ON DELETE CASCADE`, `NULL` | Photo target (if photo job) |
| `trip_id` | `UUID` | `FK -> trips.id ON DELETE CASCADE`, `NULL` | Trip target |
| `enrollment_id` | `UUID` | `FK -> face_enrollments.id ON DELETE CASCADE`, `NULL` | Enrollment target |
| `job_type` | `VARCHAR(32)` | `NOT NULL` (`photo_io`, `photo_ai`, `enrollment`, `trip_backfill`, `biometric_purge`) | Task kind |
| `celery_task_id` | `VARCHAR(128)` | `NULL` | Celery task UUID |
| `idempotency_key` | `VARCHAR(160)` | `UNIQUE NOT NULL` | e.g., `photo_ai:{photo_id}:v1` |
| `status` | `VARCHAR(24)` | `NOT NULL` (`queued`, `running`, `completed`, `failed`) | State |
| `attempts` | `SMALLINT` | `NOT NULL DEFAULT 0` | Retry count |
| `duration_ms` | `INTEGER` | `NULL` | Execution duration |
| `error_message` | `TEXT` | `NULL` | Sanitized traceback summary |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Enqueue time |
| `started_at` | `TIMESTAMPTZ` | `NULL` | Start time |
| `completed_at` | `TIMESTAMPTZ` | `NULL` | Completion time |

### 2.13 `audit_logs`
Append-only audit trail for security-sensitive and biometric lifecycle operations (no raw images or vectors stored here).

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | `UUID` | `PK` | Log ID |
| `actor_user_id` | `UUID` | `FK -> users.id ON DELETE SET NULL`, `NULL` | Acting user |
| `event_type` | `VARCHAR(64)` | `NOT NULL` | e.g., `biometric.enrolled`, `biometric.deleted`, `consent.revoked`, `invite.revoked`, `photo.downloaded` |
| `target_type` | `VARCHAR(32)` | `NOT NULL` | Entity type |
| `target_id` | `UUID` | `NULL` | Target entity UUID |
| `metadata` | `JSONB` | `NOT NULL DEFAULT '{}'` | Non-sensitive metadata |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` | Event timestamp |

---

## 3. Biometric Deletion Semantics (Hard Delete)

When a user revokes `biometric_processing` consent or triggers **Delete My Biometric Data**:
1. In a **single PostgreSQL transaction**:
   - Insert/update `user_consents` with `revoked_at = now()`.
   - `DELETE FROM face_embeddings WHERE user_id = :uid` (hard delete — no soft delete for biometric vectors).
   - `DELETE FROM face_enrollments WHERE user_id = :uid`.
   - `UPDATE detected_faces SET matched_user_id = NULL, match_confidence = NULL, match_status = 'unmatched' WHERE matched_user_id = :uid`.
   - `DELETE FROM photo_album_entries WHERE user_id = :uid AND source = 'auto_ai'`.
   - Insert `audit_logs` entry (`event_type = 'biometric.deleted'`).
2. Enqueue a `biometric_purge` job to delete any remaining enrollment selfie objects from S3 (`enrollments/{user_id}/*`) and invalidate any cached user/embedding keys in Redis.
