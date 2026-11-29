# apps/admin/Dockerfile — admin dashboard (Next.js, standalone output).
#
# Assumptions (set by the admin phase):
#   - next.config.ts sets `output: "standalone"`, so `next build` emits
#     `.next/standalone/` with its own minimal server.js.
#   - The app listens on $PORT (default 3001).
#
# Build with:  docker compose build admin

# ---- Stage 1: base ---------------------------------------------------------
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

# ---- Stage 2: pruner -------------------------------------------------------
FROM base AS pruner
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY . .
RUN npx turbo prune --scope=@ncf/admin --docker

# ---- Stage 3: installer ----------------------------------------------------
FROM base AS installer
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm --filter @ncf/admin build

# ---- Stage 4: runner -------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3001
WORKDIR /app

USER node

# Standalone output: server.js + a minimal node_modules + static assets.
COPY --from=installer --chown=node:node /app/apps/admin/.next/standalone ./
COPY --from=installer --chown=node:node /app/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=installer --chown=node:node /app/apps/admin/public ./apps/admin/public

EXPOSE 3001

CMD ["node", "apps/admin/server.js"]
