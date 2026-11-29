import { Router, type Request, type Response } from "express";
import { Prisma } from "@prisma/client";
import { UpdateOrderStatusSchema, OrderStatus } from "@ncf/shared-types";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import {
import { routeParam } from "../utils/params";
  assignAwb,
  createShiprocketOrder,
  shiprocketErrorMessage,
} from "../services/shiprocket.service";

const router = Router();

function serializeOrder(order: {
  subtotal: Prisma.Decimal;
  shippingCost: Prisma.Decimal;
  total: Prisma.Decimal;
  items?: { price: Prisma.Decimal }[];
  payment?: { amount: Prisma.Decimal } | null;
  [k: string]: unknown;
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

/** GET /api/admin/orders — filter by status, search by orderNumber / email / mobile. */
router.get("/", async (req: Request, res: Response) => {
  const { status, search } = req.query;
  const where: Prisma.OrderWhereInput = {};
  if (typeof status === "string" && status) where.status = status as Prisma.OrderWhereInput["status"];
  if (typeof search === "string" && search) {
    where.OR = [
      { orderNumber: { contains: search, mode: "insensitive" } },
      { user: { email: { contains: search, mode: "insensitive" } } },
      { shippingMobile: { contains: search } },
      { awbCode: { contains: search } },
    ];
  }
  const orders = await prisma.order.findMany({
    where,
    include: {
      user: { select: { id: true, email: true, name: true, mobile: true } },
      items: true,
      payment: true,
    },
    orderBy: { createdAt: "desc" },
  });
  res.json(orders.map(serializeOrder));
});

/** GET /api/admin/orders/:id — single order detail. */
router.get("/:id", async (req: Request, res: Response) => {
  const order = await prisma.order.findUnique({
    where: { id: routeParam(req, "id") },
    include: {
      user: { select: { id: true, email: true, name: true, mobile: true } },
      items: { include: { variant: { select: { sku: true, color: true, size: true } } } },
      payment: true,
    },
  });
  if (!order) throw new ApiError(404, "Order not found");
  res.json(serializeOrder(order));
});

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["OUT_FOR_DELIVERY", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

/**
 * PATCH /api/admin/orders/:id/status (SUPER_ADMIN, STAFF)
 * - PENDING -> CONFIRMED: creates the Shiprocket ad-hoc order, saves
 *   shiprocketOrderId + shiprocketShipmentId.
 * - CONFIRMED -> SHIPPING: assigns an AWB, saves awbCode/courierName/trackingUrl.
 * - * -> CANCELLED: restores variant stock inside a transaction.
 * Any other transition is rejected 400.
 */
router.patch("/:id/status", async (req: Request, res: Response) => {
  const parsed = UpdateOrderStatusSchema.parse(req.body) as { status: string };
  const nextStatus = parsed.status;
  const order = await prisma.order.findUnique({
    where: { id: routeParam(req, "id") },
    include: { items: { include: { variant: true } }, user: true },
  });
  if (!order) throw new ApiError(404, "Order not found");
  const current = order.status as string;
  if (!ALLOWED_TRANSITIONS[current]?.includes(nextStatus)) {
    throw new ApiError(400, `Cannot move order from ${current} to ${nextStatus}`);
  }

  if (nextStatus === OrderStatus.CANCELLED) {
    const updated = await prisma.$transaction(async (tx) => {
      for (const item of order.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }
      return tx.order.update({
        where: { id: order.id },
        data: { status: "CANCELLED" },
        include: { items: true, payment: true },
      });
    });
    res.json(serializeOrder(updated));
    return;
  }

  if (nextStatus === OrderStatus.CONFIRMED) {
    let sr;
    try {
      sr = await createShiprocketOrder({
        orderId: order.orderNumber,
        orderDate: order.createdAt.toISOString().slice(0, 10),
        pickupLocation: "Primary",
        billingCustomerName: order.user.name ?? order.user.email,
        billingAddress: order.shippingAddress,
        billingCity: order.city,
        billingPincode: order.postcode,
        billingState: order.state,
        billingCountry: "India",
        billingPhone: order.shippingMobile,
        shippingIsBilling: true,
        orderItems: order.items.map((i) => ({
          name: i.title,
          sku: i.variant.sku,
          units: i.quantity,
          sellingPrice: Number(i.price),
        })),
        paymentMethod: "Prepaid",
        subTotal: Number(order.total),
        length: 10,
        breadth: 10,
        height: 10,
        weight: Math.max(0.5, order.items.reduce((s, i) => s + i.variant.weightGrams * i.quantity, 0) / 1000),
      });
    } catch (err) {
      throw new ApiError(502, `Shiprocket order creation failed: ${shiprocketErrorMessage(err)}`);
    }
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "CONFIRMED",
        shiprocketOrderId: String(sr.orderId),
        shiprocketShipmentId: String(sr.shipmentId),
      },
      include: { items: true, payment: true },
    });
    res.json(serializeOrder(updated));
    return;
  }

  if (nextStatus === OrderStatus.SHIPPING) {
    if (!order.shiprocketShipmentId) {
      throw new ApiError(400, "Order has no Shiprocket shipment yet — confirm it first");
    }
    let awb;
    try {
      awb = await assignAwb(order.shiprocketShipmentId);
    } catch (err) {
      throw new ApiError(502, `Shiprocket AWB assignment failed: ${shiprocketErrorMessage(err)}`);
    }
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: "SHIPPING",
        awbCode: awb.awbCode,
        courierName: awb.courierName,
        trackingUrl: awb.trackingUrl,
      },
      include: { items: true, payment: true },
    });
    res.json(serializeOrder(updated));
    return;
  }

  // OUT_FOR_DELIVERY / DELIVERED (manual override; webhooks normally drive these)
  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { status: nextStatus as "OUT_FOR_DELIVERY" | "DELIVERED" },
    include: { items: true, payment: true },
  });
  res.json(serializeOrder(updated));
});

export default router;
