# Seva Sanvad — Staging & Production Deployment

For local development, see [RUNBOOK.md](./RUNBOOK.md) instead — this document
covers staging and production only.

Docker Compose runs backend + frontend + Nginx (+ Redis, + Postgres if
self-hosted) per environment. Two topologies are supported, chosen per
environment based on what infrastructure already exists:

- **Single domain, self-hosted DB** (`docker-compose.production.yml`'s
  default shape): Nginx path-routes one public domain (`/api/*` → backend,
  everything else → frontend) so browser calls are same-origin — no CORS
  preflight, no cross-origin allowlist to maintain. Postgres runs as a local
  container.
- **Two domains, external DB** (staging's actual current setup — see below):
  frontend and backend each get their own domain/vhost/TLS cert, calls
  between them are genuinely cross-origin (`CORS_ORIGINS` is load-bearing),
  and the backend connects to a Postgres server that isn't part of this
  compose stack.

Both are valid — pick whichever matches the infrastructure you actually have.
Never share servers/domains/secrets between environments.

---

## Staging (this deployment)

Current staging config, already prepared and build-tested locally:

| | |
|---|---|
| Frontend | `https://test.sevaasanvad.in` → `docker-compose.staging.yml`'s `frontend` service |
| Backend | `https://testbackend.sevaasanvad.in` → `docker-compose.staging.yml`'s `backend` service |
| Database | External Postgres at `13.207.112.1:5432`, db `testsevasanvad` — **already has schema + live data** (17 users across all roles, 8 feedback rows as of this writing). Confirmed reachable and SSL-capable (TLSv1.3). |
| Redis | Local container (no external Redis was specified) |

`backend/.env.staging` and `frontend/.env.staging` already exist locally with
real values and freshly generated secrets (JWT/cookie/CSRF/encryption/Redis
password) — gitignored, not committed. **Because the DB already has real
data, do NOT run `db:setup` or `db:seed` against it** — schema and migrations
are already applied (verified: `vles` and `citizen_profiles` tables exist,
which only land via migrations 002 and 007). Skip straight to starting the
app; only run `db:migrate` if a future code change adds a new migration file.

### Steps to bring staging up

This assumes the topology in `docker-compose.staging.yml` / `infrastructure/nginx/host-staging.conf`: **your host's own nginx** (already running on this server, alongside radius and postgres) is the only thing bound to 80/443 — there is no dockerized nginx container. Docker only publishes `backend` and `frontend` to `127.0.0.1` (ports 8001 and 3002), and the host nginx reverse-proxies to those.

You need Docker + Docker Compose + certbot installed, this repo pulled onto the server, and `demothane.operatorhubs.com` / `testbackend.sevaasanvad.in` already pointed at this server's IP (per the table above, this is presumably already the case). Then:

```bash
git clone <your-remote-url> seva-sanvad
cd seva-sanvad/code

# Copy backend/.env.staging and frontend/.env.staging onto this server —
# they exist locally (on the machine this was prepared on) but are gitignored
# so they did NOT come across in the git clone. Copy them over securely
# (scp, or paste via a root-only-readable file) rather than committing them.

export $(grep -v '^#' backend/.env.staging | xargs)
export $(grep -v '^#' frontend/.env.staging | xargs)

# Build (no local postgres service to start first — the DB is external)
docker compose -f docker-compose.staging.yml build

# Start everything — backend/frontend only, reachable at
# 127.0.0.1:8001 / 127.0.0.1:3002, not on 80/443
docker compose -f docker-compose.staging.yml up -d

# Install the host nginx vhosts (skip any server block already present for
# these domains — merge the `location` blocks instead of duplicating them)
sudo cp infrastructure/nginx/host-staging.conf \
    /etc/nginx/sites-available/seva-sanvad-staging.conf
sudo ln -s /etc/nginx/sites-available/seva-sanvad-staging.conf \
    /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# TLS — one cert per domain. If these domains don't have certs yet, issue
# them via the host nginx (certbot's nginx plugin edits the vhost in place
# and reloads automatically):
sudo certbot --nginx -d demothane.operatorhubs.com
sudo certbot --nginx -d testbackend.sevaasanvad.in

# Auto-renewal (once) — reloads the HOST nginx, not a docker container
sudo certbot renew --deploy-hook "systemctl reload nginx"
```

**Verify**: `curl https://testbackend.sevaasanvad.in/api/v1/health` → `200`
JSON payload. Log in via the browser at `https://test.sevaasanvad.in` with
the existing ADMIN account already in that DB (ask whoever set it up for the
credentials, or use Postgres to reset it — `create-admin.ts` refuses to
touch a row that already exists by design, so it won't help here since an
admin already exists). Confirm the network tab shows a proper CORS preflight
`OPTIONS` succeeding on `/api/*` calls (expected here, since these are two
separate origins — unlike the same-domain topology, this is normal, not a
bug, as long as it succeeds).

### I don't have server access to run this myself

I (Claude) only have local access to this dev machine, not your actual
staging VPS — I can't run `docker compose up` on a live public server
without SSH access. If you want me to execute the above directly, give me
SSH connection details for the staging host and I'll run it from here;
otherwise run the block above yourself.

---

## Prerequisites (general, for a from-scratch VPS)

- A VPS (Linux) with Docker + Docker Compose installed.
- A domain (or subdomain) pointed at the VPS via a DNS A record.
- Ports 80 and 443 open on the VPS firewall.
- `certbot` installed on the VPS host (not in a container — webroot method):
  `sudo apt install certbot`.
- A git remote this repo has been pushed to, that the VPS can `git clone`/`git
  pull` from (this repo was `git init`'d locally but has no remote configured
  yet).

---

## Secret generation

Generate fresh, unique secrets per environment (never reuse staging's in
production):

```bash
# JWT_SECRET, JWT_REFRESH_SECRET, COOKIE_SECRET, CSRF_SECRET, DB_PASSWORD, REDIS_PASSWORD
openssl rand -base64 32

# ENCRYPTION_KEY must be EXACTLY 32 raw characters (not base64 — count them)
openssl rand -hex 16   # produces 32 hex characters
```

---

## Env files

Copy the templates and fill in every `CHANGE_ME_*` / `*_PLACEHOLDER` value:

```bash
cp backend/.env.staging.example backend/.env.staging       # or .production
cp frontend/.env.staging.example frontend/.env.staging     # or .production
```

These stay untracked (`.gitignore` already excludes them) — never commit real
secrets.

---

## First-time app deploy — single-domain, self-hosted-DB topology

(Use this for an environment where you want Postgres running as a local
container rather than pointing at an external DB — e.g. production, unless
told otherwise. Staging's actual current setup is above instead, since it
uses an external DB and two domains.)

1. **Build the images** (source both env files into your shell first — the
   Postgres/Redis service definitions and the frontend's `NEXT_PUBLIC_*`
   build args use compose-file `${VAR}` substitution, which only reads the
   shell environment, not a service's `env_file:`):

   ```bash
   export $(grep -v '^#' backend/.env.production | xargs)
   export $(grep -v '^#' frontend/.env.production | xargs)
   docker compose -f docker-compose.production.yml build
   ```

2. **Start Postgres + Redis only**, so the database exists before running
   schema/migrations:

   ```bash
   docker compose -f docker-compose.production.yml up -d postgres redis
   ```

3. **Apply schema.sql directly, then migrations** (no `db:setup`, no demo
   seed data in production):

   ```bash
   docker compose -f docker-compose.production.yml exec -T postgres \
     psql -U $DB_USER -d $DB_NAME < backend/src/database/schema.sql

   docker compose -f docker-compose.production.yml run --rm \
     --entrypoint sh backend -c "npm run db:migrate"
   ```

4. **Create the real admin account** (never use the `admin123` demo password
   from `seed.sql` in production):

   ```bash
   docker compose -f docker-compose.production.yml run --rm \
     --entrypoint sh backend -c \
     "npm run create-admin -- --email admin@example.gov.in --mobile +91XXXXXXXXXX --name 'Admin Name'"
   ```
   Copy the printed one-time password somewhere safe (a password manager) —
   it is never logged or stored anywhere else.

5. **Start everything**, then obtain TLS certs and set up renewal — same
   webroot pattern as the staging walkthrough above, one domain instead of
   two.

---

## Routine redeploy

```bash
git pull
export $(grep -v '^#' backend/.env.<env> | xargs)
export $(grep -v '^#' frontend/.env.<env> | xargs)
docker compose -f docker-compose.<env>.yml build
docker compose -f docker-compose.<env>.yml run --rm \
  --entrypoint sh backend -c "npm run db:migrate"   # NEVER db:setup again — it drops tables
docker compose -f docker-compose.<env>.yml up -d
```

Any new migration file must be written idempotently (`IF NOT EXISTS` guards
etc.) — `migrate.ts` has no applied-migrations tracking table, it re-runs
every file in the directory on every deploy.

---

## Rollback

- **App code**: keep the previous commit's image around (`docker compose
  build` tags images locally; or `git checkout <previous-commit>` and rebuild)
  and `docker compose up -d` with it.
- **Database**: migrations are one-directional — there is no automated
  rollback and no `db-backup` service in this repo. Restore from whatever
  backup mechanism the Postgres host itself is running (e.g. the external
  DB's own scheduled backups) if a bad migration needs undoing.

---

## Notes

- In the self-hosted-DB topology, Postgres/Redis do not publish ports to the
  host (internal Docker network only) — connect via `docker compose exec
  postgres psql ...` if you need a shell. Staging's external DB is reachable
  directly since it isn't part of this compose network.
- `ENABLE_SWAGGER=false` in the production env template — never expose API
  docs publicly. Staging currently leaves it on for convenience.
- File uploads live in the `backend_uploads_<env>` named volume — back this up
  too, not just the database, if uploaded files matter.
