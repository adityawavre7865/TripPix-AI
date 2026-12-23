# 04 — AI Processing Pipeline

## 1. Pipeline Overview

TripPix AI runs two asynchronous ML pipelines on the **Celery AI worker** pool using **OpenCV**, **RetinaFace** (detection + 5-point landmark alignment), and **ArcFace** (512-D L2-normalized facial embeddings) via **InsightFace / ONNX Runtime**.

```mermaid
flowchart LR
    subgraph Enroll["Flow A: Voluntary Face Enrollment"]
        E1["1-3 Guided Selfies"] --> E2["Verify Consent + Decode/EXIF"]
        E2 --> E3["RetinaFace: Exactly 1 Face"]
        E3 --> E4["Quality Checks (Size, Blur, Pose, Light)"]
        E4 --> E5["5-Point Align + ArcFace 512-D"]
        E5 --> E6["Outlier Check + Mean + L2 Normalize"]
        E6 --> E7["Store Vector & Delete Raw Selfies"]
    end

    subgraph Photo["Flow B: Trip Photo Recognition"]
        P1["Pre-processed Image (EXIF fixed)"] --> P2["RetinaFace Multi-Face Detection"]
        P2 --> P3["Quality Gate (Skip Tiny/Blurry)"]
        P3 --> P4["5-Point Align (112x112) + ArcFace 512-D"]
        P4 --> P5["Trip-Scoped Cosine Similarity Match"]
        P5 --> P6["Margin + 1:1 Assignment Guard"]
        P6 --> P7["Write detected_faces & photo_album_entries"]
    end
```

---

## 2. Flow A: Voluntary Selfie-Based Face Enrollment

1. **Consent Pre-check:** Refuse enrollment immediately if `user_consents` does not have an active, unrevoked `biometric_processing` consent record.
2. **Capture Guidance (Mobile):** Guide the user to capture **3 selfies** (front neutral, slight left turn, slight right turn; minimum 1 valid selfie, ideally 3 for robustness to angles/lighting).
3. **Validation per Selfie (AI Worker):**
   - Apply EXIF orientation & decode with OpenCV (reject corrupted/oversized images).
   - Run RetinaFace detection: require **exactly 1 face** (`det_score >= 0.80`). Reject zero-face or multi-face selfies.
   - **Quality checks:**
     - Bounding box minimum edge: `>= 112 px` (relative to decoded image).
     - Sharpness via Laplacian variance: reject heavily motion-blurred frames (initial threshold `>= 60.0`, calibrated on sample data).
     - Head pose (yaw/pitch/roll estimated from 5 landmarks): within `±35°` for angled shots, `±20°` for frontal shot.
     - Brightness check on aligned face crop (avoid clipped white or near-black faces).
4. **Embedding Aggregation:**
   - Align each accepted crop to `112 × 112` using standard ArcFace 5-point affine transform.
   - Extract 512-D embedding per selfie and L2-normalize each vector.
   - **Consistency check (if ≥ 2 samples):** Compute pairwise cosine similarity between sample embeddings; reject if any pair is `< 0.55` (indicates different person or bad capture).
   - Compute element-wise mean of accepted embeddings and **L2-normalize** the resulting `centroid` vector.
5. **Persistence & Cleanup:**
   - Store `centroid` (and optionally `sample` rows) in `face_embeddings` with `model_version`.
   - Update `face_enrollments.status = 'active'`.
   - **Delete raw enrollment selfies** from S3 immediately (unless a user explicitly opts into temporary troubleshooting retention) and set `raw_selfies_deleted = true`.
   - Log `biometric.enrolled` in `audit_logs`.
   - Optionally enqueue `trip_backfill` for any active trips the user has already joined (Flow C below).

---

## 3. Flow B: Trip Photo Ingestion & Multi-Face Recognition

### Stage 1 — IO Worker (`photo_io` queue)
1. Download original from S3 `trips/{trip_id}/originals/{photo_id}.{ext}`.
2. Validate file signature (magic bytes) and safe pixel limit (`<= 50 MP` to prevent decompression bombs).
3. Parse EXIF (`captured_at`, `Orientation`), then apply orientation transpose (`ImageOps.exif_transpose`).
4. Convert HEIC/HEIF/PNG to RGB and generate **EXIF/GPS-stripped** WebP derivatives:
   - `preview`: max edge `1280 px`, quality `82` (also used as efficient AI worker input — avoids downloading 20 MB originals on AI workers!).
   - `thumb`: max edge `300 px`, quality `78`.
5. Upload derivatives to S3, update `photos` metadata (`width`, `height`, `captured_at`, `processing_status = 'processing_ai'`), and enqueue `photo_ai`.

### Stage 2 — AI Worker (`photo_ai` queue)
1. Load `preview` image (or a `1920 px` scaled image for dense crowd shots where small faces benefit from higher resolution) into OpenCV BGR array.
2. **RetinaFace Detection:**
   - Detect all faces with `det_score >= 0.60`.
   - Normalize bounding boxes to `[0, 1]` relative to oriented `(width, height)` so overlays render accurately across every screen size.
3. **Per-Face Quality Filter:**
   - Minimum face size `>= 36 px` on the detection canvas (faces smaller than this produce noisy embeddings).
   - Laplacian variance sharpness check (skip extreme blur; mark `match_status = 'low_quality'`).
4. **ArcFace Feature Extraction:**
   - Batch-align all passing faces (`112 × 112`) and run batched ONNX inference for 512-D embeddings.
   - L2-normalize every embedding vector.
5. **Trip-Scoped Matching:**
   - Query active `centroid` embeddings strictly for users where:
     - `trip_members.trip_id = :trip_id`
     - `trip_members.status = 'active'`
     - `trip_members.auto_album_enabled = true`
     - `face_embeddings.is_active = true`
     - `face_embeddings.model_version = :current_model_version`
     - User has active, unrevoked `biometric_processing` consent.
   - Compute cosine similarity matrix $S_{i,j} = \mathbf{f}_i \cdot \mathbf{u}_j$ (vectors are L2-normalized, so dot product = cosine similarity).
6. **Threshold, Ambiguity Margin & 1:1 Assignment Rules:**
   - **Match threshold** `T_match` (initial starting point: **`0.42`** for ArcFace cosine similarity; **must be tuned** on a labeled validation set to optimize precision).
   - **Ambiguity margin** `T_margin` (initial: **`0.08`**): if a face has top-1 similarity `s1 >= T_match`, check top-2 similarity `s2`. If `(s1 - s2) < T_margin`, mark `match_status = 'ambiguous'` rather than guessing wrong.
   - **One-to-one per photo:** If two detected faces in the same photo both match the same user `u`, assign `u` only to the face with the highest similarity score (using greedy max-score assignment or Hungarian matching). The duplicate lower-score face stays `unmatched`.
   - **Rejection Respect:** Never insert or re-activate a `photo_album_entries` row where `status = 'rejected_by_user'` (respects prior wrong-match reports).
7. **Atomic Persistence:**
   - Delete prior *auto-generated* detections only if safely re-running idempotently; write `detected_faces` rows (including embeddings for future backfill).
   - Upsert `photo_album_entries` (`source = 'auto_ai'`, `status = 'active'`) for every matched `(photo_id, user_id)`.
   - Set `photos.face_count`, `photos.processing_status = 'completed'`, and update `processing_jobs`.

---

## 4. Flow C: Late-Joiner Backfill

When an existing trip member completes enrollment (or a newly enrolled user joins a trip with existing photos):
1. Enqueue `trip_backfill` job for `(trip_id, user_id)`.
2. Query `detected_faces` in that `trip_id` where `match_status IN ('unmatched', 'ambiguous')`, `embedding IS NOT NULL`, and `model_version = :current_model_version`.
3. Compute cosine similarity against the user's new centroid embedding — takes milliseconds directly in PostgreSQL (`1 - (embedding <=> :user_vec)`), with **zero** image downloads or GPU inference.
4. For matches exceeding `T_match` (where the user does not already have an entry or `rejected_by_user` row on that photo), update `detected_faces` and insert `photo_album_entries`.

---

## 5. Model Versioning & Strategy

- Every `face_embeddings` and `detected_faces` row records `model_version` (e.g., `arcface-buffalo_l-v1`).
- Vectors from different models are **never** compared against each other.
- On future model upgrades: deploy a new `model_version` alongside the old one, run background re-embedding for active trips/users who consented, and only switch matching after verifying parity.

### Important Model Licensing Consideration
InsightFace's Python framework is MIT-licensed, but its default pretrained weights (such as `buffalo_l` / `antelopev2`) are released for **non-commercial research purposes only**.
- **For development/academic prototyping:** InsightFace `buffalo_l` is ideal and accurate.
- **Before commercial production:** Obtain a commercial license from InsightFace or swap to commercially permissive pretrained weights behind the `backend/app/ai/engine.py` interface (`FaceEngine` ABC).

---

## 6. Operational Safeguards & Failure Handling

| Concern | Mitigation |
| --- | --- |
| **Worker memory / startup latency** | Load RetinaFace + ArcFace ONNX models **once per Celery worker process** (`worker_process_init` signal), never per task. |
| **Transient S3 / DB failures** | Celery `autoretry_for=(TransientError,)`, exponential backoff (`5s`, `30s`, `120s`), max 3 retries; mark job/photo `failed` afterward with sanitized error message for manual retry. |
| **Idempotency** | Enforce `processing_jobs.idempotency_key` (`UNIQUE`) and `photo_album_entries (photo_id, user_id)` (`UNIQUE`) so retried tasks never create duplicate album entries or face rows. |
| **Accuracy calibration** | Maintain an offline evaluation harness with consented test photos measuring **False Acceptance Rate (FAR)** and **False Rejection Rate (FRR)** across `T_match` values from `0.30` to `0.60`. Never silently retrain models on unverified user reports. |
| **Match feedback integration** | When a user taps **"Not Me"**, immediately set `photo_album_entries.status = 'rejected_by_user'` and `detected_faces.match_status = 'rejected'`, and log anonymized score distributions for threshold tuning. |
