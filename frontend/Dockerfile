# syntax=docker/dockerfile:1
#
# Build from the REPO ROOT (code/), not frontend/ — this is an npm workspaces
# monorepo and frontend depends on @seva-sanvad/shared, which Docker can't
# reach from a frontend/-scoped build context:
#   docker build -f frontend/Dockerfile .
#
# NEXT_PUBLIC_* values are compiled into the client bundle at BUILD time, not
# read at container start — pass them as --build-arg (docker-compose.staging.yml
# / docker-compose.production.yml do this via `build.args`), not baked into a
# committed .env file.

FROM node:20-alpine AS base
WORKDIR /app

# ---- deps: install the full workspace tree (all 3 workspace package.json files
# must be present so `npm ci` resolves against root package-lock.json correctly) ----
FROM base AS deps
COPY package.json package-lock.json ./
COPY shared/package.json shared/package.json
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci

# ---- shared-build: frontend requires @seva-sanvad/shared's compiled dist/ ----
FROM deps AS shared-build
COPY shared/tsconfig.json shared/tsconfig.json
COPY shared/src shared/src
RUN npm run build -w shared

# ---- development: full source, used only for optional local `docker compose up`
# (bind-mounts frontend/ over this in docker-compose.yml, this CMD is the fallback) ----
FROM shared-build AS development
COPY frontend frontend
WORKDIR /app/frontend
EXPOSE 3001
CMD ["npm", "run", "dev"]

# ---- build: compile frontend (next build -> .next/standalone, given
# next.config.js already sets output: 'standalone') ----
FROM shared-build AS build
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_APP_DOMAIN
ARG NEXT_PUBLIC_ENVIRONMENT
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
ENV NEXT_PUBLIC_APP_DOMAIN=${NEXT_PUBLIC_APP_DOMAIN}
ENV NEXT_PUBLIC_ENVIRONMENT=${NEXT_PUBLIC_ENVIRONMENT}
COPY frontend frontend
WORKDIR /app/frontend
RUN npm run build

# ---- production: minimal runtime image using the Next.js standalone server.
# For this monorepo layout, the build lands at .next/standalone/frontend/server.js
# with a hoisted .next/standalone/node_modules — verified by running `next build`
# directly and inspecting the output (Next.js mirrors the workspace path under
# `standalone/`, it is not a fixed/documented path, so re-verify after any
# Next.js major-version bump). ----
FROM base AS production
ENV NODE_ENV=production
COPY --from=build /app/frontend/.next/standalone ./
COPY --from=build /app/frontend/.next/static ./frontend/.next/static
COPY --from=build /app/frontend/public ./frontend/public

RUN addgroup -S sevasanvad && adduser -S sevasanvad -G sevasanvad \
    && chown -R sevasanvad:sevasanvad /app
USER sevasanvad

WORKDIR /app/frontend
EXPOSE 3001
ENV PORT=3001
CMD ["node", "server.js"]
