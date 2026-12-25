# TripPix AI

TripPix AI is an intelligent travel photo application currently in early development.

## Status

- **Phase 0 (Complete):** GitHub setup, repository initialization, ignore rules, and environment template.
- **Phase 1 (Complete):** Requirements analysis, system architecture, ER diagram & PostgreSQL/`pgvector` schema, AI pipeline design, REST API specification, frontend navigation, backend structure, privacy/security design, and development roadmap.
- **Phase 2 (Complete):** React Native + Expo + TypeScript mobile frontend in [`mobile/`](mobile/README.md) with all 19 screens, bottom navigation (`Home`, `My Albums`, `Upload`, `Profile`), reusable UI components, and interactive mock data (no backend connected yet).
- **Phase 3 (Complete):** FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL backend in [`backend/`](backend/README.md) with all 9 database entities, JWT authentication, RBAC, invitations, photo metadata/personal albums, consent records, biometric hard deletion, Swagger docs, and pytest suite; local Docker Compose stack in `infra/docker-compose.yml`.

## Documentation

| Document | Contents |
| --- | --- |
| [01 — Requirements Analysis](docs/01-requirements-analysis.md) | Personas, functional/non-functional requirements, edge cases, MVP scope |
| [02 — System Architecture](docs/02-system-architecture.md) | Architecture diagram, component responsibilities, data flows, ADRs |
| [03 — Database Design](docs/03-database-design.md) | ER diagram, PostgreSQL + `pgvector` schema, biometric hard-delete semantics |
| [04 — AI Processing Pipeline](docs/04-ai-pipeline.md) | Enrollment, detection, recognition, backfill, thresholds, licensing notes |
| [05 — REST API Specification](docs/05-api-specification.md) | `/api/v1` conventions, endpoints, sample request/response payloads |
| [06 — Frontend Navigation](docs/06-frontend-navigation.md) | Expo Router tree, deep links, upload queue, UX states |
| [07 — Backend Structure](docs/07-backend-structure.md) | Monorepo & layered FastAPI/Celery/AI directory layout |
| [08 — Privacy & Security](docs/08-privacy-and-security.md) | Biometric privacy principles, threat model, RBAC matrix, launch checklist |
| [09 — Development Roadmap](docs/09-development-roadmap.md) | Phased delivery plan (Phase 2–8), exit criteria, risks & mitigations |

## Planned Tech Stack

- **Mobile App:** React Native, Expo & TypeScript
- **Backend API:** Python & FastAPI
- **Face Detection & Recognition:** RetinaFace + ArcFace (via InsightFace / ONNX Runtime) & OpenCV
- **Database:** PostgreSQL + `pgvector`
- **Image Storage:** AWS S3 (private bucket, pre-signed URLs)
- **Background Processing:** Celery & Redis
- **Authentication:** Firebase Authentication

## Getting Started

1. Clone the repository:
   ```bash
   git clone https://github.com/adityawavre7865/TripPix-AI.git
   cd TripPix-AI
   ```
2. Copy the environment template and configure your local values:
   ```bash
   cp .env.example .env
   ```
   (On PowerShell: `Copy-Item .env.example .env`)

## Security & GitHub Workflow

- Keep the repository **private** during development.
- Never commit `.env` files, credentials, passwords, API keys, private datasets, or generated model weights.
- Never force push or overwrite Git history.
- After every development phase:
  1. Review modified files.
  2. Run relevant tests.
  3. Check for exposed credentials.
  4. Review `git diff`.
  5. Update documentation.
  6. Commit completed work with a descriptive message.
  7. Push changes to `main`.
