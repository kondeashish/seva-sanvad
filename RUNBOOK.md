# Seva Sanvad — Local Development Runbook

Concise, verified steps to run the platform locally. Last verified: 2026‑06‑25.

## Prerequisites

- Node.js 18+ and npm 9+
- PostgreSQL running locally (the project DB already exists for development)
- Redis running locally

## Environment

Each package loads its **own** `.env` (the root `.env` is not used by the apps):

| Package    | File            | Key settings |
|------------|-----------------|--------------|
| Backend    | `backend/.env`  | `PORT=8000`, DB `seva_sanvad_dev` / `seva_sanvad` / `admin`, Redis `localhost:6379` (no password) |
| Frontend   | `frontend/.env` | `next dev` on **3001**, `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` |

So locally: **backend → http://localhost:8000**, **frontend → http://localhost:3001**.

## Install

```bash
npm install            # installs all workspaces (frontend, backend, shared)
```

## Database

The schema + migrations are already applied to `seva_sanvad_dev`. Two options:

```bash
# Additive, idempotent seed (safe to re-run) — adds villages, ASSK centers,
# linked VLE logins, SDO/Dy Collector chain, and sample feedback:
npm run db:seed

# OR full reset (DESTRUCTIVE: drops & recreates all tables, then migrates + seeds):
npm run db:setup
```

The canonical seed is `backend/src/database/seed.sql`. Migrations live in
`backend/src/database/migrations/` and run in filename order.

## Run

```bash
npm run dev            # backend (8000) + frontend (3001) together
# or individually:
npm run dev:backend
npm run dev:frontend
```

## Seeded logins

All seeded accounts use password **`admin123`**. Log in with the **email** as the username.

| Role          | Email |
|---------------|-------|
| ADMIN         | `admin@seva-sanvad.gov.in` |
| COLLECTOR     | `collector.aurangabad@maharashtra.gov.in` |
| DY_COLLECTOR  | `dycollector.aurangabad@maharashtra.gov.in` |
| SDO           | `sdo.aurangabad@maharashtra.gov.in` |
| TAHSILDAR     | `tahsildar.aurangabad@maharashtra.gov.in` |
| VLE           | `vle.aurangabad.city@maharashtra.gov.in` |

## Demo citizen flow

The seed creates kiosk **`ASSK-AB-001`** (Aurangabad City). Citizen feedback page:

```
http://localhost:3001/en/feedback/submit?kiosk_id=ASSK-AB-001
```

Submitted feedback auto-routes to the Aurangabad Tahsildar (by taluka).

## Quick API smoke test

```bash
# Health
curl http://localhost:8000/api/v1/health

# Login (returns accessToken)
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"tahsildar.aurangabad@maharashtra.gov.in","password":"admin123"}'

# Resolve a kiosk (public)
curl http://localhost:8000/api/v1/assk/kiosk/ASSK-AB-001
```

## Notes

- API base path is `/api/v1` (health at `/api/v1/health`, not `/api/health`).
- Docker compose exists but is **not** required for local dev; these steps use your local Postgres/Redis.
- For staging/production deployment, see [DEPLOYMENT.md](./DEPLOYMENT.md) instead — this document is local-dev only.
