import { Router, type Request, type Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";

const router = Router();

interface MonthlyRow {
  month: Date;
  total_revenue: Prisma.Decimal | number | null;
  captured_count: bigint | number;
  refunded_amount: Prisma.Decimal | number | null;
}

/**
 * GET /api/admin/payments/monthly (SUPER_ADMIN only, enforced in src/index.ts)
 * Groups CAPTURED/REFUNDED payments by month of paidAt, chronological.
 * Returns { month, totalRevenue, capturedCount, refundedAmount }[].
 */
router.get("/monthly", async (_req: Request, res: Response) => {
  const rows = await prisma.$queryRaw<MonthlyRow[]>`
    SELECT
      DATE_TRUNC('month', "paidAt") AS month,
      COALESCE(SUM(CASE WHEN status = 'CAPTURED' THEN amount ELSE 0 END), 0) AS total_revenue,
      COUNT(*) FILTER (WHERE status = 'CAPTURED') AS captured_count,
      COALESCE(SUM(CASE WHEN status = 'REFUNDED' THEN amount ELSE 0 END), 0) AS refunded_amount
    FROM "Payment"
    WHERE "paidAt" IS NOT NULL
    GROUP BY DATE_TRUNC('month', "paidAt")
    ORDER BY month ASC
  `;
  res.json(
    rows.map((r) => ({
      month: r.month instanceof Date ? r.month.toISOString().slice(0, 7) : String(r.month).slice(0, 7),
      totalRevenue: Number(r.total_revenue ?? 0),
      capturedCount: Number(r.captured_count ?? 0),
      refundedAmount: Number(r.refunded_amount ?? 0),
    })),
  );
});

export default router;
