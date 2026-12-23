# 05 — REST API Specification

## 1. Conventions

- **Base URL:** `/api/v1`
- **Authentication:** `Authorization: Bearer <firebase_id_token>` required on all endpoints except `/health`, `/ready`, and `/invitations/{short_code}/preview` (limited non-PII trip preview).
- **Content Type:** `application/json` (binary image uploads/downloads go directly to AWS S3 via pre-signed URLs).
- **Pagination:** Cursor-based (`?limit=30&cursor=<opaque>`) returning `{ "items": [...], "next_cursor": "..." | null }`.
- **Idempotency:** Clients may send `Idempotency-Key` header on mutating endpoints (`POST /photos/presign`, `POST /biometrics/enrollments`, `POST /trips`).
- **Rate Limiting:** Redis-backed sliding window (e.g., 120 req/min general, 30 req/min presign/invites, 10 req/hour enrollment).

### Standard Error Envelope
```json
{
  "error": {
    "code": "CONSENT_REQUIRED",
    "message": "Explicit biometric processing consent is required before face enrollment.",
    "details": {},
    "request_id": "req_01JXYZ..."
  }
}
```

---

## 2. Endpoint Catalog

### 2.1 Health & Meta
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Liveness probe |
| `GET` | `/ready` | Public | Readiness probe (DB, Redis connectivity) |

### 2.2 Auth & User Profile
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/sync` | Bearer | Verify Firebase token; create or update local `users` record |
| `GET` | `/users/me` | Bearer | Current user profile, enrollment summary, active consents |
| `PATCH` | `/users/me` | Bearer | Update `display_name` or avatar |
| `DELETE` | `/users/me` | Bearer | Delete account (hard-deletes biometrics, anonymizes profile, leaves trips) |

### 2.3 Consent & Biometric Data
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/consents` | Bearer | List current consent status & policy version history |
| `POST` | `/consents` | Bearer | Record explicit consent grant (`biometric_processing`, `photo_cloud_storage`, `terms_of_service`) |
| `POST` | `/consents/{consent_type}/revoke` | Bearer | Revoke consent (revoking `biometric_processing` triggers immediate biometric purge!) |
| `POST` | `/biometrics/enrollments/presign` | Bearer | Request 1–3 short-lived pre-signed `PUT` URLs for selfie enrollment |
| `POST` | `/biometrics/enrollments` | Bearer | Finalize uploaded selfies and enqueue async AI enrollment job |
| `GET` | `/biometrics/enrollments/current` | Bearer | Current enrollment status, quality score, sample count, `raw_selfies_deleted` |
| `DELETE` | `/biometrics` | Bearer | **Hard-delete** all face embeddings, enrollment metadata, selfies, and auto-AI matches |

### 2.4 Trips
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/trips` | Bearer | Create a new trip (creator becomes `owner`) |
| `GET` | `/trips` | Bearer | List trips the current user belongs to (with counts & cover thumbnail URL) |
| `GET` | `/trips/{trip_id}` | Member | Trip details, user's role, summary stats (`photo_count`, `my_album_count`, `processing_count`) |
| `PATCH` | `/trips/{trip_id}` | Owner/Admin | Update title, description, dates, cover photo, archive status |
| `DELETE` | `/trips/{trip_id}` | Owner | Soft-delete trip and schedule S3 cleanup |
| `POST` | `/trips/{trip_id}/leave` | Member | Leave trip (owner must transfer ownership first) |

### 2.5 Trip Members & Invitations
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/trips/{trip_id}/members` | Member | List active members, roles, enrollment status (`enrolled: true/false` — never embeddings!) |
| `PATCH` | `/trips/{trip_id}/members/me` | Member | Toggle `auto_album_enabled` for this trip |
| `PATCH` | `/trips/{trip_id}/members/{user_id}` | Owner/Admin | Change member role |
| `DELETE` | `/trips/{trip_id}/members/{user_id}` | Owner/Admin | Remove member from trip |
| `POST` | `/trips/{trip_id}/invitations` | Owner/Admin | Create invitation link + QR payload (`short_code`, expiry, `max_uses`, `default_role`) |
| `GET` | `/trips/{trip_id}/invitations` | Owner/Admin | List active/revoked invitations |
| `DELETE` | `/trips/{trip_id}/invitations/{invitation_id}` | Owner/Admin | Revoke an invitation |
| `GET` | `/invitations/{short_code}/preview` | Public/Optional | Minimal safe preview (trip title, member count, expiry status) before joining |
| `POST` | `/invitations/{short_code}/accept` | Bearer | Join the trip using invite code/token |

### 2.6 Photos & Direct S3 Uploads
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/trips/{trip_id}/photos/presign` | Member* | Batch-request pre-signed `PUT` URLs (`1–20` photos); deduplicates via `sha256_hash` |
| `POST` | `/trips/{trip_id}/photos/{photo_id}/complete` | Uploader | Confirm S3 upload completed; enqueue `photo_io` → `photo_ai` |
| `GET` | `/trips/{trip_id}/photos` | Member | List all trip photos (cursor paginated; filter by `uploader_id`, `status`, `date_from/to`) |
| `GET` | `/photos/{photo_id}` | Trip Member | Photo detail, preview URL, detected face bounding boxes (anonymized for unmatched faces) |
| `GET` | `/photos/{photo_id}/download` | Trip Member | Issue short-lived pre-signed `GET` URL (`Content-Disposition: attachment`) for original image |
| `POST` | `/photos/{photo_id}/retry` | Uploader/Admin | Retry processing for a `failed` photo |
| `DELETE` | `/photos/{photo_id}` | Uploader/Owner/Admin | Soft-delete photo and cascade-remove album visibility |

*\*If trip permissions restrict uploads, limited to `owner`, `admin`, and `photographer`.*

### 2.7 Personal Albums
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/albums` | Bearer | Summary of current user's personal albums across all active trips |
| `GET` | `/trips/{trip_id}/albums/me` | Member | Cursor-paginated photos matched to the current user in this trip |
| `GET` | `/trips/{trip_id}/albums/me/uploads` | Member | Photos uploaded by the current user in this trip |
| `DELETE` | `/trips/{trip_id}/albums/me/photos/{photo_id}` | Member | Remove a photo from my personal album (sets `hidden`) |
| `POST` | `/trips/{trip_id}/albums/me/photos/{photo_id}` | Member | Manually add a trip photo to my personal album (`source = 'manual'`) |

### 2.8 Match Feedback
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/matches/feedback` | Trip Member | Report `not_me`, `wrong_person`, or `missed_me`; `not_me` immediately suppresses that album entry |
| `GET` | `/trips/{trip_id}/feedback` | Owner/Admin | List open/resolved match feedback reports |
| `PATCH` | `/trips/{trip_id}/feedback/{feedback_id}` | Owner/Admin | Resolve or dismiss feedback |

### 2.9 Processing Status & Jobs
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/trips/{trip_id}/processing-status` | Member | Aggregate counts (`pending_upload`, `uploaded`, `processing_io`, `processing_ai`, `completed`, `failed`) |
| `GET` | `/jobs/{job_id}` | Authorized | Status of a specific background job (e.g., enrollment or backfill) |

---

## 3. Sample Key Payloads

### `POST /api/v1/trips/{trip_id}/photos/presign`
**Request:**
```json
{
  "files": [
    {
      "client_id": "local-asset-101",
      "filename": "IMG_4821.HEIC",
      "mime_type": "image/heic",
      "file_size_bytes": 3842100,
      "sha256_hash": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
    }
  ]
}
```
**Response (`200 OK`):**
```json
{
  "items": [
    {
      "client_id": "local-asset-101",
      "photo_id": "7f3c92a0-4d3b-4c76-9b29-1a85e7c9f012",
      "duplicate": false,
      "upload_url": "https://<bucket>.s3.amazonaws.com/trips/.../originals/...?X-Amz-Signature=...",
      "headers": {
        "Content-Type": "image/heic"
      },
      "expires_in_seconds": 600
    }
  ]
}
```

### `POST /api/v1/matches/feedback`
**Request:**
```json
{
  "photo_id": "7f3c92a0-4d3b-4c76-9b29-1a85e7c9f012",
  "detected_face_id": "c452ab90-18f1-4b23-a39d-9f44d0c19d77",
  "feedback_type": "not_me",
  "note": "That is my friend in the sunglasses, not me."
}
```
**Response (`201 Created`):**
```json
{
  "feedback_id": "519c8e12-2d0f-4f99-9843-77a98a2b10c1",
  "removed_from_my_album": true,
  "resolution_status": "open"
}
```
