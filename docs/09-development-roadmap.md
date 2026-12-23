# 09 — Development Roadmap

## 1. Phase Overview

```mermaid
flowchart LR
    P0["Phase 0: GitHub Setup (Done)"] --> P1["Phase 1: Architecture & Docs (Current)"]
    P1 --> P2["Phase 2: Scaffolding & Local Infra"]
    P2 --> P3["Phase 3: Auth, Consent & Security Base"]
    P3 --> P4["Phase 4: Trips, Roles & QR Invites"]
    P4 --> P5["Phase 5: S3 Uploads & Gallery Pipeline"]
    P5 --> P6["Phase 6: AI Enrollment & Recognition"]
    P6 --> P7["Phase 7: Feedback, Backfill & Erasure"]
    P7 --> P8["Phase 8: Testing, Hardening & Launch"]
```

---

## 2. Detailed Phase Plan

### Phase 2 — Project Scaffolding & Local Infrastructure
- **Deliverables:**
  - Monorepo directories (`backend/`, `mobile/`, `infra/`).
  - `infra/docker-compose.yml` running PostgreSQL 16 (`pgvector`), Redis 7, and LocalStack/MinIO (local S3).
  - FastAPI skeleton with `config.py`, structured logging, `/health` & `/ready`, SQLAlchemy 2.0 + Alembic baseline migration enabling `vector` and `pgcrypto`.
  - Expo + TypeScript + Expo Router starter app wired to environment config.
  - GitHub Actions CI workflow (lint, typecheck, unit tests, secret check).
- **Exit Criteria:** `docker compose up` brings up healthy DB/Redis/API; `/ready` returns 200; Expo app launches on emulator/device and hits `/health`.

### Phase 3 — Authentication, User Profile & Consent Foundations
- **Deliverables:**
  - Firebase Auth integration (mobile signup/login/logout + backend token verification middleware).
  - `users`, `user_consents`, and `audit_logs` models & migrations.
  - Endpoints: `/auth/sync`, `/users/me`, `/consents`, `/consents/{type}/revoke`.
  - Mobile auth screens + Consent notice UI + error envelope handling.
- **Exit Criteria:** Authenticated users sync cleanly to PostgreSQL; invalid/expired tokens return `401`; consent grants/revocations persist immutably with audit logs.

### Phase 4 — Trips, Memberships, QR Codes & Invitation Links
- **Deliverables:**
  - `trips`, `trip_members`, `trip_invitations` models, RBAC dependency helpers, rate limiting.
  - Endpoints for trip CRUD, member management, invitation creation/preview/accept/revoke.
  - Mobile Trips hub, Create Trip, Trip Settings, Members list, QR generation & scanner, and deep link handler (`/invite/[code]`).
- **Exit Criteria:** User A creates a trip, shares QR/link; User B joins via link/QR (even starting signed out); revoked/expired links fail cleanly; non-members receive `403`.

### Phase 5 — Direct S3 Upload Pipeline & Photo Gallery
- **Deliverables:**
  - `ObjectStorage` S3 service (pre-signed PUT/GET, `HEAD` verification, delete).
  - `photos` and `processing_jobs` models & endpoints (`presign`, `complete`, list, detail, download, retry, delete).
  - Celery `io` worker: magic-byte validation, EXIF orientation fix, HEIC conversion, GPS-stripped WebP `thumb` & `preview` generation.
  - Mobile persistent batch upload queue, All Photos grid (`expo-image`), full-screen viewer, save/download to device.
- **Exit Criteria:** Multi-photo batch upload (including HEIC & rotated photos) renders fast WebP grids, deduplicates identical `SHA-256` uploads, and downloads original files cleanly.

### Phase 6 — AI Face Enrollment, Recognition & Personal Albums
- **Deliverables:**
  - `face_enrollments`, `face_embeddings`, `detected_faces`, `photo_album_entries` models.
  - `backend/app/ai/` package: `FaceEngine` ABC, InsightFace/ONNX implementation (RetinaFace + ArcFace), OpenCV quality checks, centroid normalization, trip-scoped matcher with margin & 1:1 guard.
  - Celery `ai` worker tasks (`enrollment`, `photo_ai`) with model loaded once per worker process.
  - Mobile guided 3-angle selfie enrollment UI, Personal Album view (`My Album` tab & per-trip), Uploaded by Me filter, processing status screen.
- **Exit Criteria:** Test group photo with 5 enrolled participants appears in all 5 personal albums automatically while referencing only **one** stored S3 object; raw enrollment selfies are purged after embedding generation.

### Phase 7 — Feedback, Late-Joiner Backfill & Biometric Deletion
- **Deliverables:**
  - `match_feedback` endpoints + immediate suppression (`rejected_by_user`) on `"Not Me"`.
  - `trip_backfill` Celery task matching newly enrolled members against stored `detected_faces` embeddings.
  - End-to-end hard biometric deletion (`DELETE /biometrics` & consent revocation cascade + S3 selfie purge + Redis invalidation + audit record).
  - Mobile "Report Wrong Match" modal, organizer feedback review screen, and Profile → Biometrics deletion confirmation flow.
- **Exit Criteria:** Wrong-match reports remove the photo from that user's album and survive re-matching; late joiners automatically receive prior trip photos; biometric deletion leaves **zero** embedding rows or auto-AI links in PostgreSQL/S3.

### Phase 8 — Benchmarking, Security Hardening & Production Launch
- **Deliverables:**
  - Offline FAR/FRR accuracy benchmark harness on consented test photos to finalize `T_match` & `T_margin` thresholds.
  - Load tests on concurrent uploads & Celery queue throughput; memory profiling on AI workers.
  - Security audit (S3 policy, IAM least privilege, rate limits, decompression bomb tests, dependency scans, **model license audit**).
  - Production IaC (RDS `pgvector`, ElastiCache Redis, ECS/GPU workers, CloudFront signed URLs, backups, monitoring/alerts).
  - App Store / Play Store prep (including Apple Sign-In, privacy nutrition labels, biometric disclosures).
- **Exit Criteria:** All accuracy, performance, privacy, legal, and licensing checks pass; staging soak test green.

---

## 3. Key Risks & Mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| **InsightFace pretrained weight licensing** | Blocks commercial launch | Isolate behind `FaceEngine` ABC from Day 1; plan commercial license or swap to permissive weights before Phase 8 |
| **CPU-only AI worker latency on big trips** | Slow album updates | Separate `io` and `ai` queues so galleries appear immediately; batch faces per photo; use GPU instances in staging/prod |
| **False positives putting wrong photos in personal albums** | Erodes user trust & privacy | Tune for high precision (`T_match` + `T_margin` + 1:1 guard + quality gates); instant `"Not Me"` suppression |
| **iOS HEIC & EXIF orientation bugs** | Misaligned face boxes / broken previews | Normalize orientation & convert HEIC to WebP in `io` worker before AI runs; store normalized `[0, 1]` bounding boxes |
| **AWS S3 / egress costs** | Unexpected spend | Serve 300 px/1280 px WebP thumbnails in grids, full originals only on explicit download, add lifecycle policies & budget alerts |
| **Scope creep (all features at once)** | Delayed MVP | Keep strict phase gates with verified commits/pushes after every phase |
