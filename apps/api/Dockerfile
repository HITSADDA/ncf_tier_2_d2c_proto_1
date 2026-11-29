# apps/api/Dockerfile — API service (Node + Prisma).
#
# Assumptions (set by the API phase):
#   - Entry point after build is `dist/index.js` (tsc output of src/index.ts).
#     If the API phase uses a different entry (e.g. dist/server.js), update
#     the CMD below to match.
#   - Prisma schema lives at apps/api/prisma/schema.prisma and `prisma` is
#     listed in the API package dependencies (not only devDependencies),
#     so `npx prisma migrate deploy` works in the runner image.
#   - The API listens on $PORT (default 4000).
#
# Build with:  docker compose build api   (or `docker build -f apps/api/Dockerfile .`)

# ---- Stage 1: base ---------------------------------------------------------
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

# ---- Stage 2: pruner -------------------------------------------------------
# `turbo prune` produces a minimal workspace (package.json files + lockfile)
# containing only what @ncf/api and its workspace dependencies need.
FROM base AS pruner
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY . .
RUN npx turbo prune --scope=@ncf/api --docker

# ---- Stage 3: installer ----------------------------------------------------
FROM base AS installer
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
# Generate the Prisma client, then build the API.
RUN pnpm --filter @ncf/api prisma:generate
RUN pnpm --filter @ncf/api build

# ---- Stage 4: runner -------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=4000
WORKDIR /app

# Run as the non-root `node` user that ships with the official Node image.
USER node

COPY --from=installer --chown=node:node /app/out/json/ ./
COPY --from=installer --chown=node:node /app/node_modules ./node_modules
COPY --from=installer --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=installer --chown=node:node /app/apps/api/dist ./apps/api/dist
# Prisma schema + migrations are required for `migrate deploy` at startup.
COPY --from=installer --chown=node:node /app/apps/api/prisma ./apps/api/prisma
# Workspace dependency (shared-types) build output, if the API imports it
# as a compiled package.
COPY --from=installer --chown=node:node /app/packages ./packages

WORKDIR /app/apps/api
EXPOSE 4000

# Apply pending Prisma migrations, then start the API.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
