import cors from "cors";
import express, { type Express, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { env } from "./env";
import { authMiddleware, requireRole, requireStaffOrAbove, requireSuperAdmin } from "./middleware/auth";
import { errorHandler } from "./middleware/errorHandler";
import { Role } from "@ncf/shared-types";
import authRouter from "./routes/auth";
import productsRouter from "./routes/products";
import catalogRouter, { heroesRouter } from "./routes/catalog";
import shippingRouter from "./routes/shipping";
import mediaRouter from "./routes/media";
import ordersRouter from "./routes/orders";
import webhooksRouter from "./routes/webhooks";
import adminOrdersRouter from "./routes/adminOrders";
import adminProductsRouter from "./routes/adminProducts";
import adminCategoriesRouter from "./routes/adminCategories";
import adminHeroesRouter from "./routes/adminHeroes";
import adminPaymentsRouter from "./routes/adminPayments";

export const app: Express = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGINS,
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later" },
  }),
);

app.get("/health", (_req: Request, res: Response) => {
  res.json({ ok: true, service: "ncf-api", env: env.NODE_ENV });
});

// Public
app.use("/api/auth", authRouter);
app.use("/api/products", productsRouter);
app.use("/api/categories", catalogRouter);
app.use("/api/heroes", heroesRouter);
app.use("/api/shipping", shippingRouter);
app.use("/api/webhooks", webhooksRouter);

// Authenticated customer
app.use("/api/orders", authMiddleware, ordersRouter);

// Media signing — STAFF and SUPER_ADMIN only (CUSTOMER rejected).
app.use("/api/media", authMiddleware, requireStaffOrAbove, mediaRouter);

// Admin — STAFF may access orders / products / categories only.
// Heroes and payments are SUPER_ADMIN only.
app.use("/api/admin/orders", authMiddleware, requireStaffOrAbove, adminOrdersRouter);
app.use("/api/admin/products", authMiddleware, requireStaffOrAbove, adminProductsRouter);
app.use("/api/admin/categories", authMiddleware, requireStaffOrAbove, adminCategoriesRouter);
app.use("/api/admin/heroes", authMiddleware, requireSuperAdmin, adminHeroesRouter);
app.use("/api/admin/payments", authMiddleware, requireRole(Role.SUPER_ADMIN), adminPaymentsRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Not found" });
});
app.use(errorHandler);

if (require.main === module) {
  app.listen(env.PORT, () => {
    console.log(`[api] listening on http://localhost:${env.PORT}`);
  });
}

export default app;
