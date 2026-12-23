# 02 — System Architecture

## 1. High-Level Architecture

TripPix AI separates lightweight, low-latency API traffic from heavy image/AI processing and offloads all binary media transfer directly to AWS S3.

```mermaid
flowchart TD
    subgraph Client["Mobile Client (React Native + Expo + TypeScript)"]
        UI["Screens & Navigation"]
        Queue["Upload Queue & Cache"]
    end

    subgraph Auth["Identity Provider"]
        FB["Firebase Authentication"]
    end

    subgraph Cloud["Backend Platform"]
        API["FastAPI REST API (Stateless)"]
        PG[("PostgreSQL + pgvector")]
        Redis[("Redis (Broker + Cache)")]
        IOW["Celery IO Worker (HEIC, EXIF, Thumbnails)"]
        AIW["Celery AI Worker (OpenCV, RetinaFace, ArcFace)"]
        Beat["Celery Beat (Cleanup & Expiry Jobs)"]
    end

    subgraph Storage["AWS Object Storage"]
        S3[("AWS S3 (Private Bucket, SSE-KMS)")]
        CDN["CloudFront (Optional Signed URLs)"]
    end

    UI -->|"1. Sign in / Get ID Token"| FB
    UI -->|"2. HTTPS + Bearer JWT"| API
    API -->|"Verify ID Token"| FB
    API -->|"Metadata & Vector Queries"| PG
    API -->|"Enqueue Jobs / Status Cache"| Redis
    API -->|"Generate Pre-signed URLs"| S3

    Queue -->|"3. Direct PUT Upload"| S3
    UI -->|"4. Direct GET Thumbnails/Downloads"| CDN
    CDN --> S3

    Redis --> IOW
    Redis --> AIW
    Beat --> Redis

    IOW -->|"Fetch Original / Save WebP"| S3
    IOW -->|"Update Status & Metadata"| PG
    IOW -->|"Chain AI Task"| Redis

    AIW -->|"Fetch Processed Image"| S3
    AIW -->|"Query Trip Embeddings & Write Matches"| PG
```

---

## 2. Component Responsibilities

| Component | Technology | Responsibility |
| --- | --- | --- |
| **Mobile App** | React Native, Expo, TypeScript | Auth flows, consent & guided selfie capture, QR generation/scanning, direct S3 upload queue, gallery/album browsing, downloads, wrong-match reporting |
| **Identity Provider** | Firebase Authentication | Secure user signup/login, password resets, email verification, OAuth (Google; Apple later), short-lived signed ID tokens (JWT) |
| **REST API** | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0 (async) | Token verification, RBAC authorization, trip/invite/consent CRUD, pre-signed S3 URL issuance, upload completion webhook/endpoint, album queries, audit logging |
| **Primary & Vector DB** | PostgreSQL 16 + `pgvector` | Relational domain data, ACID consistency, versioned consents, audit logs, 512-D normalized face embeddings & cosine-similarity search |
| **Broker & Cache** | Redis 7 | Celery task broker/result backend, distributed locks (prevent duplicate jobs), rate-limit counters, short-lived caching of trip/user metadata |
| **IO Worker Pool** | Celery + Pillow / `pillow-heif` / OpenCV | Download original image from S3, validate magic bytes & image limits, normalize EXIF orientation, strip GPS from derivatives, convert HEIC, generate thumbnails (`thumb` 300 px, `preview` 1280 px), chain AI task |
| **AI Worker Pool** | Celery + OpenCV + InsightFace (`ONNX Runtime`) | Run RetinaFace detection, 5-point landmark alignment, quality checks, ArcFace 512-D embedding extraction, trip-scoped matching, personal album assignment, enrollment & late-joiner backfill |
| **Scheduler** | Celery Beat | Expire stale invitations, clean up abandoned `pending_upload` photo rows, purge soft-deleted S3 objects after grace period, alert on stuck jobs |
| **Object Storage** | AWS S3 (private bucket) | Encrypted storage of original photos, generated thumbnails/previews, and (optionally temporary) enrollment selfies under strictly partitioned key prefixes |

---

## 3. Core Data Flows

### 3.1 Direct-to-S3 Photo Upload & Processing
1. Client computes file size, MIME type, and `SHA-256` hash, then calls `POST /api/v1/trips/{trip_id}/photos/presign`.
2. API checks trip membership & upload permission, checks for an existing `(trip_id, sha256_hash)` duplicate, creates a `photos` row with `status = pending_upload`, and returns a short-lived S3 pre-signed `PUT` URL (e.g., 10 min TTL, exact `Content-Type` and size constraints).
3. Mobile app uploads binary bytes directly to S3.
4. Client calls `POST /api/v1/trips/{trip_id}/photos/{photo_id}/complete`.
5. API verifies the object exists in S3 (`HEAD` check + size validation), marks `status = uploaded`, creates a `processing_jobs` record, and enqueues an IO task on Redis.
6. **IO Worker** downloads original → validates magic bytes → applies EXIF orientation → generates stripped WebP `thumb` & `preview` → uploads derivatives to S3 → updates dimensions & `captured_at` → enqueues **AI Worker** task.
7. **AI Worker** runs RetinaFace + ArcFace → compares embeddings against **only** enrolled consented members of that trip → writes `detected_faces` and `photo_album_entries` in a single DB transaction → marks `status = completed`.

### 3.2 S3 Key Layout (Logical Isolation)

```text
s3://<bucket-name>/
├── trips/{trip_id}/originals/{photo_id}.{ext}      # Private, encrypted, never public
├── trips/{trip_id}/previews/{photo_id}.webp        # 1280px max edge, EXIF GPS stripped
├── trips/{trip_id}/thumbs/{photo_id}.webp          # 300px max edge, EXIF GPS stripped
└── enrollments/{user_id}/{enrollment_id}.jpg       # Optional temporary; deleted after embedding by default
```

---

## 4. Key Technical Decisions (ADRs)

### ADR-01: Firebase Authentication + FastAPI Token Verification
- **Decision:** Use Firebase Authentication for client identity; FastAPI verifies Firebase ID tokens via `firebase-admin` on every request and maps `firebase_uid` to an internal PostgreSQL UUID `users.id`.
- **Why:** Avoids building custom password hashing, email verification, refresh token rotation, and OAuth plumbing while keeping full RBAC and data ownership inside PostgreSQL.
- **Trade-off:** External dependency on Firebase Auth; mitigated by abstracting token verification behind a clean `AuthProvider` interface so it could be swapped for Auth0/Cognito later.

### ADR-02: Direct-to-S3 Pre-Signed Uploads
- **Decision:** Clients upload photos directly to AWS S3 using short-lived pre-signed `PUT` URLs rather than streaming multipart payloads through FastAPI.
- **Why:** Prevents large photo batches from exhausting FastAPI worker memory/bandwidth, reduces latency, and allows horizontal scaling of uploads independently of API servers.
- **Trade-off:** Requires a two-step (`presign` → `PUT` → `complete`) protocol and a scheduled cleanup job for abandoned `pending_upload` records.

### ADR-03: PostgreSQL + `pgvector` (Single Database for MVP)
- **Decision:** Store 512-D ArcFace embeddings directly in PostgreSQL using the `pgvector` extension instead of introducing a separate vector database (Pinecone, Qdrant, Milvus).
- **Why:** Eliminates dual-write consistency bugs — critical for **biometric deletion** (hard-deleting a user's consent/enrollment deletes their vectors in the **exact same ACID transaction** as relational rows). With trip-scoped matching (typically 5–100 members per trip), exact/indexed cosine search in PostgreSQL takes sub-millisecond time.
- **Trade-off:** If the platform later scales to tens of millions of stored `detected_faces` vectors across huge enterprise tenants, read replicas or a dedicated vector store can be considered.

### ADR-04: Strictly Trip-Scoped Face Matching
- **Decision:** Every recognition query filters candidate `face_embeddings` by `trip_members.trip_id = :trip_id AND consent_granted = true`.
- **Why:** Simultaneously boosts **accuracy** (comparing against ~10–50 people instead of millions dramatically lowers false positives), **performance**, and **privacy** (prevents cross-trip biometric identification).

### ADR-05: Separate Celery Queues (`io` vs. `ai`)
- **Decision:** Run separate Celery queues for lightweight image I/O (`io`) and heavy ML inference (`ai`).
- **Why:** Keeps fast thumbnail generation responsive so trip galleries populate quickly even while AI recognition batches back up. Allows deploying CPU-only workers for `io` and GPU/high-RAM instances for `ai` independently.
- **Why not run models inside FastAPI:** Model weights consume 500 MB–1.5 GB RAM per worker process and block CPU/GPU threads, which would starve HTTP request handling.

### ADR-06: InsightFace (RetinaFace + ArcFace) + OpenCV
- **Decision:** Standardize on RetinaFace (multi-face detection + 5-point landmarks) and ArcFace (512-D normalized embeddings) executed via InsightFace & ONNX Runtime, with OpenCV handling preprocessing, alignment, blur/brightness checks, and color conversion.
- **Why:** Strong benchmark accuracy on unconstrained group/outdoor photos, handles small/angled faces well, and runs cleanly via ONNX Runtime on both CPU and CUDA GPUs.
- **Important Licensing Note:** While the InsightFace codebase is MIT-licensed, several default pretrained model packs (including `buffalo_l`) carry **non-commercial research licenses**. Before monetizing/launching commercially, TripPix AI must either license commercial weights from InsightFace or swap to commercially permissive models (e.g., Apache-2.0/MIT-trained weights) behind the `FaceEngine` abstraction interface.

### ADR-07: Single Stored Photo, Many-to-Many Personal Albums
- **Decision:** Store each unique photograph once in S3 and `photos`, and represent personal album membership via `photo_album_entries(trip_id, photo_id, user_id)`.
- **Why:** Zero storage duplication when 5 participants appear in the same photo; instant removal of a single user's album entry on wrong-match report or deletion without affecting other participants.

---

## 5. Deployment Topology (Target)

| Environment | Infrastructure |
| --- | --- |
| **Local Development** | Docker Compose (`postgres` with `pgvector`, `redis`, `api`, `worker-io`, `worker-ai`, optional LocalStack/MinIO for S3); Expo dev client on phone/emulator |
| **Staging** | Managed PostgreSQL (RDS with `pgvector`), ElastiCache Redis, containerized FastAPI + Celery workers (ECS/Fargate or GPU EC2 for AI worker), private staging S3 bucket |
| **Production** | Multi-AZ RDS PostgreSQL (`pgvector`), replicated Redis, autoscaling FastAPI + IO workers, GPU/high-CPU autoscaling AI workers, private S3 bucket with SSE-KMS + CloudFront signed URLs, centralized logs/metrics & alerts |
