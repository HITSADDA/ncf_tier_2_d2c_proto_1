import { Router, type Request, type Response } from "express";
import { Prisma } from "@prisma/client";
import { CreateOrderSchema } from "@ncf/shared-types";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { generateOrderNumber } from "../utils/orderNumber";
import { checkServiceability, shiprocketErrorMessage } from "../services/shiprocket.service";

const router = Router();

interface OrderItemInput {
  variantId: string;
  quantity: number;
}

interface CreateOrderInput {
  items: OrderItemInput[];
  shippingMobile: string;
  shippingAddress: string;
  postcode: string;
  city: string;
  state: string;
  saveAddress?: boolean;
  paymentMethod?: string;
}

function serializeOrder(order: {
  id: string;
  orderNumber: string;
  userId: string;
  status: string;
  subtotal: Prisma.Decimal;
  shippingCost: Prisma.Decimal;
  total: Prisma.Decimal;
  shippingMobile: string;
  shippingAddress: string;
  postcode: string;
  city: string;
  state: string;
  shiprocketOrderId: string | null;
  shiprocketShipmentId: string | null;
  awbCode: string | null;
  courierName: string | null;
  trackingUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  items?: { id: string; variantId: string; title: string; price: Prisma.Decimal; quantity: number }[];
  payment?: { id: string; amount: Prisma.Decimal; status: string; method: string | null; paidAt: Date | null } | null;
}) {
  return {
    ...order,
    subtotal: Number(order.subtotal),
    shippingCost: Number(order.shippingCost),
    total: Number(order.total),
    items: order.items?.map((i) => ({ ...i, price: Number(i.price) })),
    payment: order.payment ? { ...order.payment, amount: Number(order.payment.amount) } : null,
  };
}

/**
 * POST /api/orders (auth) — creates an order.
 * - 400 when shippingMobile / shippingAddress / postcode are missing.
 * - Totals are recalculated from DB variant prices, never trusted from the client.
 * - Delivery cost is verified via Shiprocket serviceability for the real weight.
 * - Stock is checked and decremented atomically inside prisma.$transaction;
 *   insufficient stock aborts the whole order.
 * - Payment is recorded as CAPTURED for the order total (COD/prepaid handled
 *   upstream by the storefront; the amount recorded is always the DB total).
 * - The user's mobile is updated and the shipping address is saved as the
 *   default Address when saveAddress is set.
 */
router.post("/", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) throw new ApiError(401, "Authentication required");
  const parsed = CreateOrderSchema.parse(req.body) as CreateOrderInput;

  if (!parsed.shippingMobile || !parsed.shippingAddress || !parsed.postcode) {
    throw new ApiError(400, "shippingMobile, shippingAddress and postcode are required");
  }
  if (!parsed.items || parsed.items.length === 0) {
    throw new ApiError(400, "Order must contain at least one item");
  }
  if (!parsed.city || !parsed.state) {
    throw new ApiError(400, "city and state are required");
  }

  const variantIds = [...new Set(parsed.items.map((i) => i.variantId))];
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds } },
    include: { product: { select: { name: true, isActive: true } } },
  });
  if (variants.length !== variantIds.length) {
    throw new ApiError(400, "One or more items are no longer available");
  }
  const byId = new Map(variants.map((v) => [v.id, v]));
  for (const item of parsed.items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new ApiError(400, "Item quantity must be a positive integer");
    }
    const variant = byId.get(item.variantId);
    if (!variant || !variant.product.isActive) {
      throw new ApiError(400, "One or more items are no longer available");
    }
  }

  const totalWeightGrams = parsed.items.reduce(
    (sum, i) => sum + (byId.get(i.variantId)?.weightGrams ?? 500) * i.quantity,
    0,
  );
  const subtotal = parsed.items.reduce(
    (sum, i) => sum + Number(byId.get(i.variantId)?.price ?? 0) * i.quantity,
    0,
  );

  let shippingCost = 0;
  try {
    const svc = await checkServiceability(parsed.postcode, totalWeightGrams);
    if (!svc.serviceable) throw new ApiError(400, "Delivery is not available for this postcode");
    shippingCost = svc.extraCost;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(502, `Could not verify delivery cost: ${shiprocketErrorMessage(err)}`);
  }
  const total = Math.round((subtotal + shippingCost) * 100) / 100;

  // Create with a retry loop: orderNumber is random-suffixed, collisions are
  // possible in principle and the unique constraint is the arbiter.
  const slimById = new Map(
    [...byId.entries()].map(([k, v]) => [
      k,
      { id: v.id, sku: v.sku, price: v.price, stock: v.stock, product: { name: v.product.name } },
    ]),
  );
  let created: Awaited<ReturnType<typeof createOrderTx>> | null = null;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3 && !created; attempt++) {
    try {
      created = await createOrderTx(parsed, userId, subtotal, shippingCost, total, slimById);
    } catch (err) {
      lastError = err;
      if ((err as { code?: string })?.code === "P2002") continue;
      throw err;
    }
  }
  if (!created) throw lastError instanceof Error ? lastError : new ApiError(500, "Could not create order");
  res.status(201).json(serializeOrder(created));
});

async function createOrderTx(
  parsed: CreateOrderInput,
  userId: string,
  subtotal: number,
  shippingCost: number,
  total: number,
  byId: Map<string, { id: string; sku: string; price: Prisma.Decimal; stock: number; product: { name: string } }>,
) {
  return prisma.$transaction(async (tx) => {
    // Atomic stock check + decrement: updateMany with stock >= quantity
    // fails (count 0) if another concurrent order took the stock first.
    for (const item of parsed.items) {
      const updated = await tx.productVariant.updateMany({
        where: { id: item.variantId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (updated.count === 0) {
        throw new ApiError(400, `Insufficient stock for item ${item.variantId}`);
      }
    }

    const order = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        userId,
        status: "PENDING",
        subtotal: new Prisma.Decimal(subtotal.toFixed(2)),
        shippingCost: new Prisma.Decimal(shippingCost.toFixed(2)),
        total: new Prisma.Decimal(total.toFixed(2)),
        shippingMobile: parsed.shippingMobile,
        shippingAddress: parsed.shippingAddress,
        postcode: parsed.postcode,
        city: parsed.city,
        state: parsed.state,
        items: {
          create: parsed.items.map((item) => {
            const variant = byId.get(item.variantId);
            return {
              variantId: item.variantId,
              title: variant?.product.name ?? "Product",
              price: new Prisma.Decimal(Number(variant?.price ?? 0).toFixed(2)),
              quantity: item.quantity,
            };
          }),
        },
        payment: {
          create: {
            amount: new Prisma.Decimal(total.toFixed(2)),
            status: "CAPTURED",
            method: parsed.paymentMethod ?? "PREPAID",
            paidAt: new Date(),
          },
        },
      },
      include: { items: true, payment: true },
    });

    await tx.user.update({
      where: { id: userId },
      data: { mobile: parsed.shippingMobile },
    });

    if (parsed.saveAddress) {
      await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
      await tx.address.create({
        data: {
          userId,
          line1: parsed.shippingAddress,
          city: parsed.city,
          state: parsed.state,
          postcode: parsed.postcode,
          isDefault: true,
        },
      });
    }
    return order;
  });
}

/** GET /api/orders/my (auth) — the signed-in customer's order history. */
router.get("/my", async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) throw new ApiError(401, "Authentication required");
  const orders = await prisma.order.findMany({
    where: { userId },
    include: { items: true, payment: true },
    orderBy: { createdAt: "desc" },
  });
  res.json(orders.map(serializeOrder));
});

export default router;
