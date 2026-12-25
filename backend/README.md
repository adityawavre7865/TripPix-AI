# TripPix AI — FastAPI Backend (`backend/`)

Python + FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL backend implementing TripPix AI's core domain entities, authentication, RBAC, invitations, photo metadata/personal album APIs, consent management, and biometric data lifecycle.

## Database Entities (9)

1. `users` (`User`)
2. `trips` (`Trip`)
3. `trip_members` (`TripMember`) — unique `(trip_id, user_id)`, RBAC roles
4. `invitations` (`Invitation`) — stores SHA-256 `token_hash` only, never raw tokens
5. `photos` (`Photo`) — metadata & object storage references only (no image binaries)
6. `face_embeddings` (`FaceEmbedding`) — hard-deleted immediately on biometric erasure
7. `photo_faces` (`PhotoFace`) — many-to-many link between `photos` and `users` (personal albums)
8. `processing_jobs` (`ProcessingJob`) — idempotent background job tracker
9. `consent_records` (`ConsentRecord`) — versioned consent & revocation audit history

## Local Setup

### 1. Start PostgreSQL & Redis (Docker)

```bash
docker compose -f infra/docker-compose.yml up -d
```

### 2. Configure Environment & Python Venv

```powershell
cd backend
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### 3. Run Alembic Migrations

```powershell
.\.venv\Scripts\alembic.exe upgrade head
```

### 4. Start the API Server (with Swagger UI)

```powershell
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- OpenAPI Schema: `http://localhost:8000/openapi.json`

### 5. Run Tests

```powershell
.\.venv\Scripts\pytest.exe -v
```

## API Endpoints

- **Health:** `GET /health`, `GET /ready`
- **Authentication:** `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
- **Trips:** `POST /trips`, `GET /trips`, `GET /trips/{trip_id}`, `PUT /trips/{trip_id}`, `DELETE /trips/{trip_id}`
- **Members & Invitations:** `POST /trips/{trip_id}/invite`, `POST /trips/join`, `GET /trips/{trip_id}/members`, `DELETE /trips/{trip_id}/members/{user_id}`
- **Photos & Personal Albums:** `POST /trips/{trip_id}/upload`, `GET /trips/{trip_id}/photos`, `GET /trips/{trip_id}/my-album`, `DELETE /photos/{photo_id}`
- **Face Registration & Erasure:** `POST /members/register-face`, `DELETE /members/face-data`
