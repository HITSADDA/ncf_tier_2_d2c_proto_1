# @ncf/admin — Admin dashboard

Next.js (App Router) admin dashboard for the Nova Code Forge Tier 2 D2C
store. Runs on **port 3001** (`pnpm --filter @ncf/admin dev`).

## What it does

- **Auth.js v5 (Credentials)** — sign-in calls the API
  `POST /api/auth/verify-credentials` with `requireAdminPanelAccess: true`.
  Only `SUPER_ADMIN` and `STAFF` accounts can sign in; the API access token
  is stored on the JWT session and never sent to the browser.
- **Role-aware navigation** — the sidebar hides Heroes and Payments for
  `STAFF`; those pages also enforce `SUPER_ADMIN` server-side.
- **Dashboard** — revenue, pending orders, product/stock counts, low-stock
  variants and recent orders, all computed from live API data.
- **Orders** — status filter tabs, search by order number / AWB / customer /
  mobile, full delivery address, and one-click status transitions.
- **Stock** — product table with inline sort-order editing, expandable
  variant rows with inline stock editing, and a full create/edit product
  form with signed Cloudinary uploads.
- **Categories** — full CRUD.
- **Heroes** (`SUPER_ADMIN` only) — per-page (home / men / women / kids)
  hero editor with Cloudinary image replacement.
- **Payments** (`SUPER_ADMIN` only) — monthly totals bar chart (Recharts)
  plus a formatted INR breakdown table.

## Setup

```bash
cp .env.example .env.local   # fill in AUTH_SECRET etc.
pnpm install                  # from the repo root
pnpm --filter @ncf/admin dev  # http://localhost:3001
```

The API must be running at `INTERNAL_API_URL` (default
`http://localhost:4000`). Image uploads are signed server-side: the browser
asks this app's `GET /api/media/sign` route, which proxies to the API's
`POST /api/media/sign` with the admin's session token. No Cloudinary secret
lives in this app.

## API contract (assumed — owned by apps/api)

| Call | Purpose |
| --- | --- |
| `POST /api/auth/verify-credentials` | Verify staff login, return `{ user, apiAccessToken }` |
| `GET /api/admin/orders` | Admin order list (bare array; includes `user`, items, payment) |
| `PATCH /api/admin/orders/:id/status` | Order status transition (`{ status }`, per `ORDER_STATUS_FLOW`) |
| `GET /api/admin/products` | Product list with variants + images (bare array) |
| `POST /api/admin/products`, `PATCH /api/admin/products/:id`, `DELETE /api/admin/products/:id` | Product CRUD (`CreateProductSchema`, partial on PATCH; PATCH replaces variants/images) |
| `PATCH /api/admin/products/variants/:variantId/stock` | Variant stock update (`{ variantId, stock }`) |
| `GET/POST/PATCH/DELETE /api/admin/categories[/:id]` | Category CRUD (DELETE blocked while products reference it) |
| `GET /api/admin/heroes/:pageSlug` | Banners for a page (array; first is the hero) |
| `PUT /api/admin/heroes/:pageSlug` | Upsert hero (`HeroBannerSchema`: `ctaText`, `ctaLink`, `publicId` required) |
| `GET /api/admin/payments/monthly` | Monthly `{ month, totalRevenue, capturedCount, refundedAmount }` |
| `POST /api/media/sign` | Cloudinary upload signature (`{ folder? }`) |

## Types

`Role`, `OrderStatus`, `Gender` and `PaymentStatus` are imported from
`@ncf/shared-types` (see `src/lib/types.ts`), as are the DTO types
(`OrderDTO`, `ProductDTO`, `CategoryDTO`, `HeroBannerDTO`) and the Zod
schemas the server actions validate with (`CreateProductSchema`,
`CategorySchema`, `HeroBannerSchema`, `UpdateOrderStatusSchema`,
`UpdateVariantStockSchema`). Admin-only view models (extra Prisma /
Shiprocket fields the admin routes include) live in that same file.
