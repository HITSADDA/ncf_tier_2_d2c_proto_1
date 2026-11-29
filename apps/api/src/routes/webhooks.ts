import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { env } from "../env";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";

const router = Router();

const ShiprocketWebhookSchema = z.object({
  order_id: z.union([z.string(), z.number()]).optional(),
  awb: z.union([z.string(), z.number()]).optional(),
  awb_code: z.union([z.string(), z.number()]).optional(),
  current_status: z.string().optional(),
  status: z.string().optional(),
  shipment_status: z.string().optional(),
});

const STATUS_MAP: Record<string, string> = {
  "OUT FOR DELIVERY": "OUT_FOR_DELIVERY",
  "OUT_FOR_DELIVERY": "OUT_FOR_DELIVERY",
  DELIVERED: "DELIVERED",
  "DELIVERED TO CONSIGNEE": "DELIVERED",
};

/**
 * POST /api/webhooks/shiprocket
 * Authenticates with the x-api-key header against SHIPROCKET_WEBHOOK_SECRET.
 * Maps OUT FOR DELIVERY -> OUT_FOR_DELIVERY and DELIVERED -> DELIVERED,
 * updating the Order matched by shiprocketOrderId or awbCode.
 * Unknown statuses are acknowledged without changing the order.
 */
router.post("/shiprocket", async (req: Request, res: Response) => {
  const apiKey = req.headers["x-api-key"];
  if (typeof apiKey !== "string" || apiKey !== env.SHIPROCKET_WEBHOOK_SECRET) {
    throw new ApiError(401, "Invalid webhook signature");
  }
  const parsed = ShiprocketWebhookSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new ApiError(400, "Invalid webhook payload");

  const rawStatus = (parsed.data.current_status ?? parsed.data.status ?? parsed.data.shipment_status ?? "")
    .toString()
    .trim()
    .toUpperCase();
  const mapped = STATUS_MAP[rawStatus];
  const shiprocketOrderId = parsed.data.order_id !== undefined ? String(parsed.data.order_id) : undefined;
  const awbCode = parsed.data.awb !== undefined ? String(parsed.data.awb) : parsed.data.awb_code !== undefined ? String(parsed.data.awb_code) : undefined;

  if (mapped && (shiprocketOrderId || awbCode)) {
    const order = await prisma.order.findFirst({
      where: {
        OR: [
          ...(shiprocketOrderId ? [{ shiprocketOrderId }] : []),
          ...(awbCode ? [{ awbCode }] : []),
        ],
      },
    });
    if (order) {
      await prisma.order.update({
        where: { id: order.id },
        data: { status: mapped as "OUT_FOR_DELIVERY" | "DELIVERED" },
      });
    }
  }
  res.json({ ok: true });
});

export default router;
