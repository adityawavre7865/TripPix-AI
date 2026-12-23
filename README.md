# TripPix AI

TripPix AI is an intelligent travel photo application currently in early development.

## Status

- **Phase 0 (Complete):** GitHub setup, repository initialization, ignore rules, and environment template.

## Planned Tech Stack

- **Mobile App:** React Native & Expo
- **Backend API:** Python & FastAPI
- **Database:** PostgreSQL
- **Cache / Queue:** Redis
- **AI / ML:** Custom and/or API-backed AI models (weights and private datasets excluded from Git)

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
