"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ExternalLink } from "lucide-react";
import type { OrderStatus } from "@ncf/shared-types";
import { fetchMyOrders, type Order } from "@/lib/api";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS_VARIANT: Record<string, "default" | "success" | "warning" | "info" | "destructive" | "secondary"> = {
  PENDING: "warning",
  CONFIRMED: "info",
  PROCESSING: "info",
  PACKED: "info",
  SHIPPED: "info",
  OUT_FOR_DELIVERY: "info",
  DELIVERED: "success",
  CANCELLED: "destructive",
  RETURNED: "secondary",
  REFUNDED: "secondary",
};

function statusBadge(status: OrderStatus) {
  return (
    <Badge variant={STATUS_VARIANT[status] ?? "secondary"}>
      {status.replace(/_/g, " ")}
    </Badge>
  );
}

export default function OrdersPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login?callbackUrl=/orders");
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;
    const token = session?.apiAccessToken;
    if (!token) {
      setError("Your session has expired. Please log in again.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    fetchMyOrders(token)
      .then((list) => {
        if (!cancelled) setOrders(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load orders");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, session?.apiAccessToken]);

  if (status === "loading" || loading) {
    return <p className="p-8 text-neutral-500">Loading your orders…</p>;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold">My Orders</h1>
      {error ? (
        <p className="mt-6 text-red-600">{error}</p>
      ) : orders.length === 0 ? (
        <p className="mt-6 text-neutral-500">
          You have no orders yet. Browse the shop to place your first order.
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => {
            const total = order.totalAmount ?? order.total ?? 0;
            const trackingUrl =
              order.trackingUrl ??
              (order.awbCode
                ? `https://shiprocket.co/tracking/${order.awbCode}`
                : undefined);
            return (
              <Card key={order.id}>
                <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
                  <div>
                    <CardTitle className="text-base">
                      Order {order.orderNumber}
                    </CardTitle>
                    <p className="mt-1 text-sm text-neutral-500">
                      {new Date(order.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  {statusBadge(order.status)}
                </CardHeader>
                <CardContent className="space-y-3">
                  <ul className="space-y-1 text-sm">
                    {order.items.map((item, index) => (
                      <li key={item.id ?? `${order.id}-${index}`} className="flex justify-between gap-4">
                        <span>
                          {item.title ?? "Item"}
                          {item.color ? ` · ${item.color}` : ""}
                          {item.size ? ` / ${item.size}` : ""} × {item.quantity}
                        </span>
                        <span>{formatINR(item.price * item.quantity)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex items-center justify-between border-t pt-3 text-sm">
                    <span className="font-semibold">Total: {formatINR(total)}</span>
                    {order.paymentStatus && (
                      <span className="text-neutral-500">
                        Payment: {order.paymentStatus}
                      </span>
                    )}
                  </div>
                  {trackingUrl && (
                    <a
                      href={trackingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-600 hover:underline"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Track shipment
                      {order.awbCode ? ` (AWB ${order.awbCode})` : ""}
                    </a>
                  )}
                  {order.awbCode && !order.trackingUrl && (
                    <p className="text-sm text-neutral-500">AWB: {order.awbCode}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
