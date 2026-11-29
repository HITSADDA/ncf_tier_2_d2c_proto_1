# Nova Code Forge — Tier 2 D2C E-commerce Monorepo

Production-grade, containerised D2C e-commerce monorepo for Nova Code Forge:
a customer storefront, an admin dashboard, and a shared API — one repo,
one install, one `docker compose up`.

> **Status:** Phase 1 (root scaffolding + shared types) and Phase 5
> (infrastructure) are in place. App code (API, storefront, admin) is built
> by the later phases in `apps/`.

## Monorepo layout

```
ncf_tier_2_d2c_proto_1/
├── apps/
│   ├── api/            # API — Fastify/Express + Prisma/PostgreSQL + Redis
│   ├── storefront/     # Customer storefront — Next.js (port 3000)
│   └── admin/          # Admin dashboard — Next.js (port 3001)
├── packages/
│   └── shared-types/   # @ncf/shared-types — shared enums, Zod schemas, DTOs
├── infra/
│   └── Caddyfile       # Reverse proxy (storefront/admin/api hostnames)
├── docker-compose.yml  # postgres + redis + api + storefront + admin + caddy
├── .env.example        # Copy to .env and fill in — never commit a real .env
├── package.json        # pnpm workspaces + Turborepo scripts
├── pnpm-workspace.yaml # Workspace definition (apps/*, packages/*)
├── tsconfig.base.json  # Strict TypeScript base config
└── turbo.json          # Turborepo build/dev/lint/typecheck pipelines
```

## Package names (fixed — do not rename without updating every importer)

| Package | Name |
| --- | --- |
| Shared types | `@ncf/shared-types` |
| API | `@ncf/api` |
| Storefront | `@ncf/storefront` |
| Admin | `@ncf/admin` |

The Dockerfiles and root `db:*` scripts reference the `@ncf/*` names above.
If an app phase names its package differently, update `apps/*/Dockerfile`
(`turbo prune --scope=…`) and the root `package.json` `db:*` scripts to match.

Import shared types in any app:

```ts
import { LoginSchema, type CreateOrderInput, OrderStatus } from "@ncf/shared-types";
```

## Prerequisites

- Node.js ≥ 20
- pnpm ≥ 9 (`corepack enable && corepack prepare pnpm@9.12.0 --activate`)
- Docker + Docker Compose v2 (for the containerised route)

## Run locally (no Docker)

```bash
cp .env.example .env   # fill in DATABASE_URL / REDIS_URL / AUTH_SECRET …
pnpm install
pnpm dev               # runs all apps in parallel via Turborepo
```

Then open:

| Service | URL |
| --- | --- |
| Storefront | http://localhost:3000 |
| Admin | http://localhost:3001 |
| API | http://localhost:4000 |

Useful scripts (all run from the repo root):

```bash
pnpm build       # turbo run build (dependencies first, via ^build)
pnpm lint        # turbo run lint
pnpm typecheck   # turbo run typecheck
pnpm db:migrate  # prisma migrate dev (API)
pnpm db:deploy   # prisma migrate deploy (API, used by the Docker entrypoint)
pnpm db:seed     # seed the database (API)
pnpm db:studio   # Prisma Studio
```

## Run with Docker Compose (recommended)

```bash
cp .env.example .env   # fill in real values first
docker compose up --build
```

| Service | Host port | Container |
| --- | --- | --- |
| Caddy (reverse proxy) | 80 / 443 | `caddy:2-alpine` |
| Storefront | 3000 | Next.js standalone |
| Admin | 3001 | Next.js standalone |
| API | 4000 | Node + Prisma (`prisma migrate deploy` runs on start) |
| PostgreSQL 16 | 5432 | `postgres:16-alpine`, volume `pgdata` |
| Redis 7 | 6379 | `redis:7-alpine`, volume `redisdata` |

Through Caddy (add to `/etc/hosts` if `*.localhost` does not already resolve):

| URL | Serves |
| --- | --- |
| http://storefront.localhost | Storefront |
| http://admin.localhost | Admin dashboard |
| http://api.localhost | API |
| http://localhost | Storefront (default site; `/api/*` proxies to the API) |

Stop everything (keep data): `docker compose down`
Stop and wipe local data: `docker compose down -v`

## Seed credentials

The API seed creates these accounts (see `apps/api` seed — change the
passwords in production; they are development defaults only):

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@store.com` | `Admin@123456` |
| Staff | `staff@store.com` | `Staff@123456` |

## Environment variables

Every variable is documented with a comment in `.env.example`. The required
ones are:

- `DATABASE_URL`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`
- `REDIS_URL`
- `AUTH_SECRET` (shared by the API and both Next.js apps)
- `INTERNAL_API_URL` (server-side, e.g. `http://api:4000` in Docker),
  `NEXT_PUBLIC_API_URL` (browser-side, e.g. `http://api.localhost`),
  `NEXTAUTH_URL`, `NEXTAUTH_URL_ADMIN`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`,
  `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`
- `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_WEBHOOK_SECRET`,
  `SHIPROCKET_PICKUP_POSTCODE`
- `CORS_ALLOWED_ORIGINS`, `PORT` / `API_PORT` / `STOREFRONT_PORT` / `ADMIN_PORT`

## Shared types (`packages/shared-types`)

`@ncf/shared-types` is the single source of truth for the contracts between
the apps. It exports:

- Enums (Zod enum + TS union + const object): `Role` (`SUPER_ADMIN`,
  `STAFF`, `CUSTOMER`), `OrderStatus` (`PENDING`, `CONFIRMED`, `SHIPPING`,
  `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`), `Gender` (`MEN`, `WOMEN`,
  `UNISEX`, `KIDS`), `PaymentStatus` (`CAPTURED`, `FAILED`, `REFUNDED`),
  plus `HeroPageSlug` (`home`, `men`, `women`, `kids`) and the order
  status flow (`ORDER_STATUS_FLOW`, `TERMINAL_ORDER_STATUSES`).
- Zod schemas + `z.infer` types: `LoginSchema`, `RegisterSchema`,
  `CreateProductSchema`, `UpdateVariantStockSchema`, `CreateOrderSchema`,
  `UpdateOrderStatusSchema`, `HeroBannerSchema`, `CategorySchema`,
  `PostcodeCheckResponseSchema` (and supporting schemas for addresses,
  variants, pagination, …).
- DTO types: `ProductDTO`, `OrderDTO`, `UserDTO`, `CategoryDTO`,
  `HeroBannerDTO`, `AddressDTO`, `CartItemDTO`, plus `ApiResponse<T>` and
  `PaginatedResponse<T>`.

Build / typecheck it alone:

```bash
pnpm --filter @ncf/shared-types build
pnpm --filter @ncf/shared-types typecheck
```

## Notes for app phases

- Next.js apps must set `output: "standalone"` in `next.config.ts` — the
  storefront/admin Dockerfiles assume the standalone output.
- The API Dockerfile assumes the built entry point is `apps/api/dist/index.js`
  and that `prisma` is a runtime dependency (so `prisma migrate deploy`
  works in the runner image). Update the `CMD` if the entry point differs.
- The API seed must create the admin/staff accounts listed above.
