# apps/storefront/Dockerfile — customer storefront (Next.js, standalone output).
#
# Assumptions (set by the storefront phase):
#   - next.config.ts sets `output: "standalone"`, so `next build` emits
#     `.next/standalone/` with its own minimal server.js.
#   - The app listens on $PORT (default 3000).
#
# Build with:  docker compose build storefront

# ---- Stage 1: base ---------------------------------------------------------
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

# ---- Stage 2: pruner -------------------------------------------------------
FROM base AS pruner
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY . .
RUN npx turbo prune --scope=@ncf/storefront --docker

# ---- Stage 3: installer ----------------------------------------------------
FROM base AS installer
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm --filter @ncf/storefront build

# ---- Stage 4: runner -------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app

USER node

# Standalone output: server.js + a minimal node_modules + static assets.
COPY --from=installer --chown=node:node /app/apps/storefront/.next/standalone ./
COPY --from=installer --chown=node:node /app/apps/storefront/.next/static ./apps/storefront/.next/static
COPY --from=installer --chown=node:node /app/apps/storefront/public ./apps/storefront/public

EXPOSE 3000

# Next.js standalone server. It serves from apps/storefront/server.js
# inside the standalone tree.
CMD ["node", "apps/storefront/server.js"]
