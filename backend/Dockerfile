# syntax=docker/dockerfile:1
#
# Build from the REPO ROOT (code/), not backend/ — this is an npm workspaces
# monorepo and backend depends on @seva-sanvad/shared, which Docker can't
# reach from a backend/-scoped build context:
#   docker build -f backend/Dockerfile .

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

# ---- shared-build: backend requires @seva-sanvad/shared's compiled dist/ ----
FROM deps AS shared-build
COPY shared/tsconfig.json shared/tsconfig.json
COPY shared/src shared/src
RUN npm run build -w shared

# ---- development: full source, used only for optional local `docker compose up`
# (bind-mounts backend/ over this in docker-compose.yml, this CMD is the fallback) ----
FROM shared-build AS development
COPY backend backend
WORKDIR /app/backend
EXPOSE 8000
CMD ["npm", "run", "dev"]

# ---- build: compile backend TypeScript (tsc -> backend/dist) ----
FROM shared-build AS build
COPY backend backend
RUN npm run build -w backend

# ---- production: minimal runtime image, prod deps only, compiled output only ----
FROM base AS production
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY shared/package.json shared/package.json
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci --omit=dev
COPY --from=shared-build /app/shared/dist shared/dist
COPY --from=build /app/backend/dist backend/dist

RUN addgroup -S sevasanvad && adduser -S sevasanvad -G sevasanvad \
    && mkdir -p backend/uploads backend/logs \
    && chown -R sevasanvad:sevasanvad /app
USER sevasanvad

WORKDIR /app/backend
EXPOSE 8000
CMD ["node", "dist/server.js"]
