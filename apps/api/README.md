# @ncf/api — Backend API

Express + TypeScript + Prisma (PostgreSQL) backend for the Nova Code Forge
Tier 2 D2C prototype. Serves the storefront (`http://localhost:3000`) and
the admin panel (`http://localhost:3001`) on port **4000**.

## Setup

```bash
cp .env.example .env   # fill in real values
npm install
npx prisma generate
npx prisma migrate dev
npm run seed
npm run dev
```

## Assumptions / upstream dependencies (Phase 1, not yet in this repo)

- `packages/shared-types` (`@ncf/shared-types`) does **not** exist in this
  repo yet, and neither does the root `tsconfig.base.json`. This package
  therefore:
  - imports shared enums/schemas from `@ncf/shared-types` (with a
    `tsconfig` `paths` fallback to `../../packages/shared-types/src/index`),
  - uses a self-contained `tsconfig.json` instead of extending the missing
    `../../tsconfig.base.json` (same strict settings the base would carry).
  - Once Phase 1 lands those files, switch the tsconfig back to
    `"extends": "../../tsconfig.base.json"` and remove nothing else.
- The shared-types schemas are used with these assumed shapes (field names
  follow the Prisma models in `prisma/schema.prisma`):
  `LoginSchema { email, password, requireAdminPanelAccess? }`,
  `RegisterSchema { email, password, name?, mobile? }`,
  `CreateOrderSchema { items: [{ variantId, quantity }], shippingMobile,
  shippingAddress, postcode, city, state, saveAddress?, paymentMethod? }`,
  `CreateProductSchema { name, slug, description?, categoryId, gender,
  fashionType?, basePrice, sortOrder?, isActive?, variants?, images? }`,
  `UpdateVariantStockSchema { stock }`, `UpdateOrderStatusSchema { status }`,
  `HeroBannerSchema { pageSlug, title, subtitle?, ctaText?, ctaLink?,
  imageUrl, publicId?, isActive?, sortOrder? }`,
  `CategorySchema { name, slug, description?, sortOrder? }`,
  `PostcodeCheckResponseSchema { serviceable, estimatedDays, extraCost,
  courierName, ... }`.

## Routes

- Public: `GET /health`, `GET /api/products`, `GET /api/products/:slug`,
  `GET /api/categories`, `GET /api/heroes/:pageSlug`,
  `GET /api/shipping/check/:postcode`
- Auth: `POST /api/auth/verify-credentials`, `POST /api/auth/register`
- Customer (JWT): `POST /api/orders`, `GET /api/orders/my`
- Media (STAFF+): `POST /api/media/sign`
- Admin (STAFF: orders/products/categories; SUPER_ADMIN only: heroes/payments):
  `GET/PATCH /api/admin/orders[/:id/status]`, `GET/POST/PATCH/DELETE
  /api/admin/products`, `PATCH /api/admin/products/variants/:id/stock`,
  `DELETE /api/admin/products/images/:imageId`,
  `GET/POST/PATCH/DELETE /api/admin/categories`,
  `GET/POST/PUT/DELETE /api/admin/heroes`,
  `GET /api/admin/payments/monthly`
- Webhook: `POST /api/webhooks/shiprocket` (`x-api-key` header)
