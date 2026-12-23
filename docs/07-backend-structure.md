# 07 — Backend & Monorepo Folder Structure

## 1. Recommended Monorepo Layout

```text
TripPix-AI/
├── docs/                            # Phase 1 architecture & planning docs
├── mobile/                          # React Native + Expo + TypeScript app
├── backend/                         # Python + FastAPI + Celery + AI workers
├── infra/                           # Docker Compose, deployment manifests, Terraform (later)
├── .env.example                     # Root environment template
├── .gitignore
└── README.md
```

---

## 2. Backend Folder Structure (`backend/`)

The backend separates **HTTP API**, **business services**, **database access**, **Celery workers**, and **ML inference** so FastAPI stays fast and lightweight (no ML model imports inside API routes!).

```text
backend/
├── pyproject.toml                   # Dependencies, ruff, mypy, pytest config
├── alembic.ini                      # Database migration config
├── Dockerfile.api                   # Lightweight image (FastAPI + uvicorn)
├── Dockerfile.worker-io             # Image IO worker (Pillow, pillow-heif, OpenCV)
├── Dockerfile.worker-ai             # AI worker (OpenCV, InsightFace, ONNX Runtime)
├── app/
│   ├── __init__.py
│   ├── main.py                      # FastAPI app factory, lifespan, middleware, routers
│   ├── core/
│   │   ├── config.py                # Pydantic Settings (reads env vars strictly)
│   │   ├── logging.py               # Structured JSON logging + correlation IDs
│   │   ├── exceptions.py            # Typed domain exceptions & error envelope handlers
│   │   ├── security.py              # Firebase Admin token verification & AuthProvider ABC
│   │   ├── permissions.py           # Trip RBAC policy helpers (owner/admin/photographer/member)
│   │   └── rate_limit.py            # Redis-backed sliding window rate limiter
│   ├── db/
│   │   ├── base.py                  # SQLAlchemy DeclarativeBase + common mixins
│   │   ├── session.py               # AsyncEngine/AsyncSession (API) & sync Session (Celery)
│   │   └── migrations/              # Alembic migration scripts (incl. pgvector extension)
│   ├── models/                      # SQLAlchemy ORM models (NOT ignored by .gitignore!)
│   │   ├── user.py                  # User, UserConsent
│   │   ├── biometric.py             # FaceEnrollment, FaceEmbedding
│   │   ├── trip.py                  # Trip, TripMember, TripInvitation
│   │   ├── photo.py                 # Photo, DetectedFace, PhotoAlbumEntry
│   │   ├── feedback.py              # MatchFeedback
│   │   └── system.py                # ProcessingJob, AuditLog
│   ├── schemas/                     # Pydantic v2 request/response DTOs
│   │   ├── common.py                # CursorPage, ErrorResponse, HealthResponse
│   │   ├── user.py
│   │   ├── consent.py
│   │   ├── biometric.py
│   │   ├── trip.py
│   │   ├── invitation.py
│   │   ├── photo.py
│   │   ├── album.py
│   │   └── feedback.py
│   ├── repositories/                # Focused DB query modules (no HTTP/FastAPI imports)
│   │   ├── user_repo.py
│   │   ├── consent_repo.py
│   │   ├── biometric_repo.py        # Hard-delete queries & trip-scoped vector lookup
│   │   ├── trip_repo.py
│   │   ├── photo_repo.py
│   │   └── album_repo.py
│   ├── services/                    # Business orchestration layer
│   │   ├── auth_service.py          # Firebase sync & account deletion
│   │   ├── consent_service.py       # Grant/revoke consent + purge trigger
│   │   ├── biometric_service.py     # Enrollment orchestration & hard deletion
│   │   ├── trip_service.py          # Trip CRUD, membership, leave
│   │   ├── invitation_service.py    # Token hashing, short codes, accept, revoke
│   │   ├── photo_service.py         # Presign, dedupe, S3 HEAD verify, download URLs
│   │   ├── album_service.py         # Personal album queries, hide/manual add
│   │   ├── feedback_service.py      # Report wrong/missed match & immediate suppression
│   │   └── audit_service.py         # Append-only audit logging
│   ├── storage/
│   │   ├── base.py                  # ObjectStorage ABC
│   │   └── s3.py                    # Boto3 S3 implementation (presign PUT/GET, HEAD, delete)
│   ├── api/
│   │   ├── deps.py                  # FastAPI dependencies (current_user, db, trip_access)
│   │   └── v1/
│   │       ├── router.py            # Aggregates all v1 routers
│   │       ├── health.py
│   │       ├── auth.py
│   │       ├── users.py
│   │       ├── consents.py
│   │       ├── biometrics.py
│   │       ├── trips.py
│   │       ├── invitations.py
│   │       ├── photos.py
│   │       ├── albums.py
│   │       ├── feedback.py
│   │       └── jobs.py
│   ├── workers/
│   │   ├── celery_app.py            # Celery config, queues ('io', 'ai', 'maintenance'), Beat schedule
│   │   ├── tasks_io.py              # EXIF fix, magic-byte validation, HEIC->WebP thumbnails
│   │   ├── tasks_ai.py              # Enrollment, photo recognition, late-joiner backfill
│   │   └── tasks_maintenance.py     # Purge pending uploads, expire invites, biometric S3 cleanup
│   └── ai/
│       ├── engine.py                # FaceEngine ABC (swappable backend for licensing/upgrades)
│       ├── insightface_engine.py    # RetinaFace + ArcFace ONNX Runtime implementation
│       ├── preprocessing.py         # OpenCV decode, EXIF transpose, quality/blur/pose checks
│       ├── matcher.py               # Cosine similarity, margin check, 1:1 assignment (Hungarian/greedy)
│       └── enrollment.py            # Multi-selfie consistency check & centroid L2 normalization
└── tests/
    ├── conftest.py                  # Test DB, mocked Firebase auth, mocked S3
    ├── unit/                        # Matcher, preprocessing, token hashing, RBAC unit tests
    ├── integration/                 # API + PostgreSQL/pgvector + Celery eager tests
    └── eval/                        # Offline FAR/FRR accuracy benchmark harness (private dataset excluded from Git!)
```

---

## 3. Architectural Guardrails

1. **No AI imports in `api/` or `services/`:** `Dockerfile.api` must never install heavy ONNX/InsightFace packages. Communication with AI workers happens strictly through Redis/Celery task signatures and PostgreSQL rows.
2. **Async API, Sync Workers:** FastAPI uses async SQLAlchemy (`asyncpg`) for high concurrency; Celery workers use synchronous SQLAlchemy (`psycopg`) to avoid nested event-loop pitfalls inside prefork worker processes.
3. **Explicit Transaction Boundaries:** Biometric deletion and photo match persistence execute inside single atomic database transactions.
4. **Swappable Interfaces:** `AuthProvider` (`security.py`), `ObjectStorage` (`storage/base.py`), and `FaceEngine` (`ai/engine.py`) allow clean mocking in tests and future provider/model swaps without rewriting business logic.
5. **Strict Config Validation:** `config.py` validates required secrets at startup and refuses to boot in `production` with placeholder values or wildcard CORS (`*`).
