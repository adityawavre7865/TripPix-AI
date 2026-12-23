# 08 — Privacy, Biometrics & Security Requirements

Because TripPix AI processes **biometric identifiers (face embeddings)** and **private personal photographs**, privacy and security are core architectural requirements—not afterthoughts.

---

## 1. Biometric Privacy Principles

Aligned with **GDPR Article 9** (special category biometric data) and India's **Digital Personal Data Protection (DPDP) Act 2023**:

| Principle | Implementation in TripPix AI |
| --- | --- |
| **Explicit Opt-In Consent** | No face enrollment or recognition runs for a user until they actively grant `biometric_processing` consent with a tracked `policy_version`. Skipping enrollment does not lock them out of trips. |
| **Purpose Limitation** | Embeddings are used **solely** to match enrolled users into their own personal albums within trips they actively joined—never for advertising, third-party profiling, or cross-trip search. |
| **Data Minimization** | Raw enrollment selfies are **deleted from S3 immediately** after embedding extraction succeeds (`raw_selfies_deleted = true`). Derivative thumbnails/previews strip EXIF GPS coordinates. |
| **Right to Erasure** | Revoking biometric consent or clicking **Delete Face Data** triggers an immediate **hard delete** of `face_embeddings`, `face_enrollments`, auto-matched `detected_faces.matched_user_id`, and `auto_ai` album entries in one ACID transaction, plus S3 selfie purge and Redis cache invalidation. |
| **Transparency & Auditability** | Users can see whether they are enrolled, what policy version they accepted, and download/review consent status. All biometric lifecycle events write to append-only `audit_logs`. |

> **Design Question for Legal Review Before Public Launch:** In group photos containing non-enrolled participants or bystanders, embeddings for `unmatched` faces are temporarily retained in `detected_faces` to enable late-joiner backfill. Set a configurable **retention TTL** (e.g., purge unmatched face vectors after `N` days post-trip end) and document this clearly in the Privacy Policy.

---

## 2. Threat Model & Mitigations

| Threat | Risk | Mitigation |
| --- | --- | --- |
| **Unauthorized access to private trip photos** | High | Every photo/album/download endpoint checks active `trip_members` row server-side. S3 bucket is strictly private; clients only get short-lived pre-signed URLs (5–10 min TTL). |
| **Cross-trip biometric leakage** | High | Matching SQL strictly joins `trip_members` filtered by `trip_id`. Unmatched faces in other trips are never exposed or labeled with other users' names. |
| **S3 bucket misconfiguration / public leak** | Critical | Enable S3 **Block Public Access** at account & bucket level, enforce bucket policy requiring TLS (`aws:SecureTransport`) and KMS/AES-256 encryption, scan IaC in CI. |
| **Invitation link brute-force / leak** | Medium | Generate high-entropy cryptographic invite tokens/codes; store only `SHA-256` hash (`token_hash`) in DB; enforce expiration, optional `max_uses`, rate limiting, and one-click revocation. |
| **Malicious file upload / decompression bomb** | High | Allow-list MIME types (`jpeg`, `png`, `heic`), enforce S3 `content-length-range` policy, verify magic bytes in IO worker before decoding, set strict Pillow `MAX_IMAGE_PIXELS` limit (50 MP), never trust client filenames for S3 keys. |
| **GPS / location leak via photo EXIF** | Medium | Strip EXIF metadata (including GPS coordinates) from all `thumb` and `preview` WebP derivatives served in galleries. Only authorized trip members can request original downloads. |
| **Spoofed enrollment (enrolling someone else's photo)** | High | Require explicit account auth, guided multi-angle selfie capture, single-face validation, and rate limits. Post-MVP: add active/passive liveness detection. |
| **Exposure of raw face embeddings** | High | API endpoints **never** return embedding vectors to clients, and embeddings are never written to logs, Redis plaintext caches, or error traces. |
| **Database backup retention after erasure** | Medium | Document backup rotation window (e.g., 30 days) and ensure a deleted-user tombstone process prevents restored backups from resurrecting erased biometric data. |
| **Secrets / credentials leakage in Git** | Critical | `.gitignore` blocks `.env`, keystores, credentials, weights, and private datasets; run secret scanning on every phase commit and use cloud secret managers (AWS Secrets Manager / Parameter Store) in staging/prod. |

---

## 3. Authentication & Authorization Matrix

| Action | `owner` | `admin` | `photographer` | `member` | Non-Member |
| --- | :---: | :---: | :---: | :---: | :---: |
| View trip metadata & All Photos | ✅ | ✅ | ✅ | ✅ | ❌ |
| View / download own Personal Album | ✅ | ✅ | ✅ | ✅ | ❌ |
| Upload photos | ✅ | ✅ | ✅ | ✅* | ❌ |
| Delete own uploaded photo | ✅ | ✅ | ✅ | ✅ | ❌ |
| Delete any trip photo | ✅ | ✅ | ❌ | ❌ | ❌ |
| Create / revoke invites & QR codes | ✅ | ✅ | ❌ | ❌ | ❌ |
| Manage roles / remove members | ✅ | ✅ | ❌ | ❌ | ❌ |
| Report wrong match in own album | ✅ | ✅ | ✅ | ✅ | ❌ |
| Resolve feedback reports | ✅ | ✅ | ❌ | ❌ | ❌ |
| Delete trip / transfer ownership | ✅ | ❌ | ❌ | ❌ | ❌ |

*\*Configurable per trip if organizer restricts uploads to designated photographers.*

---

## 4. Infrastructure & API Security Checklist

- [ ] TLS 1.2+ enforced across API, S3, CloudFront, PostgreSQL, and Redis.
- [ ] Firebase Admin SDK verifies token signature, expiry (`exp`), issuer (`iss`), and audience (`aud`).
- [ ] Strict CORS allow-list (no wildcard `*` in staging/production).
- [ ] Security headers set on API responses (`X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, etc.).
- [ ] Redis-backed rate limiting on auth sync, invite acceptance, presign, and enrollment endpoints.
- [ ] Database uses least-privilege app role (no superuser access in runtime containers).
- [ ] S3 lifecycle policies auto-delete expired temporary enrollment objects and orphaned multipart uploads.
- [ ] Automated dependency vulnerability scanning (`pip-audit`, `npm audit`) and secret scanning in CI.
- [ ] **Commercial Model License Audit:** Confirm commercial rights for face detection/recognition pretrained weights before any public or paid launch (do not ship non-commercial InsightFace weights in a commercial product).
- [ ] Legal review of Privacy Policy, Terms of Service, Biometric Consent Notice, and age-gating rules (especially if minors appear in family trip photos).
