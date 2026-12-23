# 01 — Requirements Analysis

## 1. Project Concept

**TripPix AI** is a privacy-first, AI-powered mobile application for group travel photography. Trip members create or join a shared trip, optionally enroll their face via voluntary selfies, and upload group photographs from one or more devices. The backend automatically detects faces, recognizes enrolled trip participants, and maps each photo into every matched participant's **personal album**.

If a single photograph contains five registered and enrolled participants, that photo is referenced **once** in storage and appears in **all five personal albums** automatically (many-to-many album assignment without duplicating image files).

---

## 2. User Personas

| Persona | Primary Goals | Key Actions |
| --- | --- | --- |
| **Trip Organizer (`owner` / `admin`)** | Coordinate group photo collection and manage access | Create/archive trips, generate or revoke QR codes & invite links, manage members/roles, review trip processing status and flagged matches |
| **Photographer (`photographer` / `member`)** | Share trip photos reliably from mobile | Batch-upload photos (including on flaky networks), track upload/AI progress, view uploaded photos |
| **Participant (`member`)** | Effortlessly receive every photo they appear in while controlling their biometric data | Join via QR/link, opt in to selfie face enrollment, browse & download personal album, report wrong matches, revoke consent or delete biometric data |

---

## 3. Functional Requirements

| ID | Requirement | Core User Story / Acceptance Notes | Priority |
| --- | --- | --- | --- |
| **FR-01** | **User Registration & Login** | Users register/sign in securely via Firebase Authentication (email/password, Google Sign-In; Apple Sign-In for iOS release). Backend creates/syncs a local user profile on first verified token. | MVP |
| **FR-02** | **Trip Creation & Management** | Authenticated users can create trips (title, description, dates, cover photo), view their trips, update trip details, archive/delete trips, and leave trips. | MVP |
| **FR-03** | **Invitations via QR & Links** | Trip organizers generate expiring invitation links and scannable QR codes (deep-linked into the app). Organizers can set max uses, expiration, and revoke links at any time. | MVP |
| **FR-04** | **Voluntary Selfie Face Enrollment** | Users explicitly consent before capturing 1–3 guided selfies. Enrollment validates a single clear face per image, checks quality (blur, pose, lighting), computes an averaged L2-normalized embedding, and allows re-enrollment or skipping (users can still join trips and browse All Photos without enrolling). | MVP |
| **FR-05** | **Multi-Photographer Photo Uploads** | One or multiple trip members can batch-upload photos directly to private AWS S3 via pre-signed URLs. Supports JPEG, PNG, and HEIC (converted server-side). Detects duplicate uploads via content hash (`SHA-256`) within a trip. | MVP |
| **FR-06** | **Multi-Face Detection** | Background AI worker detects all visible faces per photograph using RetinaFace, storing bounding boxes, detection confidence, landmarks, and quality scores. | MVP |
| **FR-07** | **Participant Recognition** | Computes ArcFace 512-D embeddings for detected faces and matches them **strictly against enrolled, consented members of the same trip** using cosine similarity with threshold and ambiguity margins. | MVP |
| **FR-08** | **Automatic Personal Album Assignment** | Each photo containing *N* recognized participants is linked to all *N* personal albums via `photo_album_entries` (single stored image asset, *N* album references). Users can also see photos they uploaded in an "Uploaded by Me" filter. | MVP |
| **FR-09** | **View & Download Photographs** | Users browse fast-loading thumbnails/previews in grids, open full-resolution photos in a viewer, and download/save individual photos (or batch select) to their device using short-lived pre-signed URLs. | MVP |
| **FR-10** | **Report Incorrect Matches** | Any participant can flag a wrong match (false positive in their album) or report a missed match. Flagged false positives are immediately suppressed from that user's album pending review and never re-added by re-matching. | MVP |
| **FR-11** | **Consent & Biometric Data Deletion** | Users view/grant/revoke versioned consents (biometric processing, cloud photo processing). Revoking biometric consent or requesting biometric deletion **hard-deletes** their face embeddings, enrollment selfies, and unlinks auto-AI face identities immediately, leaving an immutable audit entry. | MVP |

---

## 4. Critical Edge Cases

| Scenario | Required Handling |
| --- | --- |
| **Group photo with 10+ faces (mix of enrolled, unenrolled, strangers)** | Enrolled members matched above threshold are assigned to their albums; unenrolled/stranger faces remain unmatched (`matched_user_id = NULL`) and are never labeled or stored as user identities. |
| **Late-joining member enrolls after photos are already uploaded** | Trigger an asynchronous **backfill job** that matches the member's new embedding against stored `detected_faces` embeddings for their existing trips — no need to re-download or re-run face detection on original images. |
| **Member leaves trip or revokes biometric consent** | Leaving a trip removes access to trip photos and hides their trip-specific `photo_album_entries`. Revoking biometric consent deletes `face_enrollments` and `face_embeddings` across the platform and clears `detected_faces.matched_user_id` pointing to that user. |
| **Duplicate photo uploaded by two photographers** | Content hash (`SHA-256`) scoped per `(trip_id, sha256_hash)` prevents storing or processing an exact duplicate twice; API returns the existing photo record with `duplicate: true`. |
| **Rotated EXIF / iOS HEIC images** | Worker applies EXIF orientation normalization before OpenCV processing and converts HEIC/HEIF to JPEG/WebP derivatives so bounding boxes align accurately with rendered images. |
| **Two visually similar people (or twins) in the same trip** | Top-1 vs. top-2 cosine similarity margin check reduces false positives; ambiguous matches are withheld rather than misassigned, and users can manually report/confirm. |
| **Same person appearing once vs. falsely matched twice in one photo** | One-to-one assignment per photo prevents assigning two distinct detected faces in the same photograph to the same user ID (highest-confidence face wins; secondary face marked unmatched). |
| **Blurry, dark, occluded, or extreme profile faces** | Quality filtering flags low-score faces so they are skipped for matching instead of injecting false positives. |
| **Poor mobile connectivity during trip** | Mobile app maintains a local persistent upload queue with chunk/file retry and resumable UX states (`pending`, `uploading`, `processing`, `completed`, `failed`). |
| **No-face photos (landscapes, food, tickets)** | Stored normally and visible in the trip's **All Photos** gallery; `processing_status = completed` with `face_count = 0`. |

---

## 5. Non-Functional Requirements

| Category | Target / Requirement |
| --- | --- |
| **Performance (API)** | Non-AI REST endpoints p95 < 250 ms; photo list pagination < 300 ms using indexed cursor queries and cached thumbnails. |
| **Performance (AI Pipeline)** | Single 12 MP photo end-to-end processing target: < 2–5 s on GPU worker, < 8–15 s on CPU worker (async, non-blocking to uploads). |
| **Scalability** | Stateless FastAPI instances behind load balancer; horizontally scalable Celery workers split by `io` (thumbnails/HEIC) and `ai` (RetinaFace/ArcFace) queues; S3 handles image bandwidth directly. |
| **Accuracy & Safety** | Favor **precision over recall** in personal album assignment (missing a blurry photo is less harmful than putting someone else's photo in a private album). Default thresholds tuned via validation set. |
| **Reliability & Idempotency** | Celery tasks are idempotent; failed uploads/jobs retry with exponential backoff (up to 3 attempts) and transition cleanly to `failed` with actionable status for retry. |
| **Privacy & Compliance** | Explicit opt-in biometric consent, strict trip-level tenant isolation, encryption at rest and in transit, hard deletion of biometric vectors on request (aligned with GDPR Art. 9 and India DPDP Act 2023). |
| **Cost Efficiency** | Direct-to-S3 uploads, WebP thumbnails (300 px & 1280 px), lifecycle policies for raw/deleted objects, and storing `detected_faces` embeddings so backfill avoids re-running inference. |
| **Observability** | Structured JSON logs with correlation/job IDs, Celery task metrics (duration, queue depth, failure rate), health/readiness endpoints, and error tracking (no PII or raw vectors in logs). |

---

## 6. MVP Scope vs. Post-MVP

| In Scope (MVP) | Deferred (Post-MVP) |
| --- | --- |
| Email/password & Google authentication via Firebase | Apple Sign-In (required before public iOS App Store launch), SSO |
| Trips, QR + deep-link invites, member roles | Sub-trips/day-by-day chapters, public shareable web galleries |
| Voluntary selfie enrollment (1–3 selfies) + deletion | Active video liveness detection / 3D anti-spoofing |
| Direct S3 upload, HEIC conversion, thumbnails, dedupe | Perceptual-hash near-duplicate burst grouping ("best shot") |
| RetinaFace + ArcFace recognition & personal albums | On-device preview detection, natural-language photo search |
| View, download, report wrong match, consent controls | Automated cloud backup sync, photo printing/editing, push-notification digests |

---

## 7. Key Assumptions

1. Users grant explicit consent before biometric enrollment; non-enrolled users can still participate in trips, upload photos, and browse the shared **All Photos** gallery.
2. Trip photos are visible only to authenticated members of that trip (subject to trip privacy settings and album opt-in rules).
3. Face recognition is scoped strictly within a single trip — TripPix AI **never** performs global cross-trip or internet-wide facial search.
4. Pretrained model licensing (notably InsightFace non-commercial weights) will be reviewed and resolved prior to commercial launch (see [04 — AI Pipeline](./04-ai-pipeline.md) and [08 — Privacy and Security](./08-privacy-and-security.md)).
