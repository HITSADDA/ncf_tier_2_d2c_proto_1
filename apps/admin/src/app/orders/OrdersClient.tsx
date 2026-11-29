"use client";

import { useMemo, useState } from "react";
import { updateOrderStatus } from "@/lib/actions";
import { NEXT_ORDER_STATUSES, ORDER_STATUSES, type AdminOrder } from "@/lib/types";
import type { OrderStatus } from "@ncf/shared-types";
import { formatDateTime, formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { Tabs } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Filter = "ALL" | OrderStatus;

export function OrdersClient({ orders }: { orders: AdminOrder[] }) {
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map = new Map<Filter, number>([["ALL", orders.length]]);
    for (const status of ORDER_STATUSES) {
      map.set(status, orders.filter((order) => order.status === status).length);
    }
    return map;
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter !== "ALL" && order.status !== filter) return false;
      if (!needle) return true;
      return [
        order.orderNumber,
        order.awbCode ?? "",
        order.trackingNumber ?? "",
        order.user?.name ?? "",
        order.user?.email ?? "",
        order.shippingMobile,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [orders, filter, query]);

  async function handleStatusChange(order: AdminOrder, nextStatus: OrderStatus) {
    if (nextStatus === order.status) return;
    setError(null);
    setUpdatingId(order.id);
    const result = await updateOrderStatus(order.id, nextStatus);
    setUpdatingId(null);
    if (!result.ok) {
      setError(result.error ?? "Could not update the order status.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={filter}
          onValueChange={(value) => setFilter(value as Filter)}
          options={[
            { value: "ALL", label: "All", count: counts.get("ALL") },
            ...ORDER_STATUSES.map((status) => ({
              value: status,
              label: status.replaceAll("_", " "),
              count: counts.get(status) ?? 0,
            })),
          ]}
        />
        <Input
          type="search"
          placeholder="Search order no., AWB, customer or mobile…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="lg:w-80"
          aria-label="Search orders"
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Card>
        <CardContent className="p-0">
          {visibleOrders.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              No orders match this filter.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Deliver to</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Move to</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleOrders.map((order) => {
                  const nextStatuses = NEXT_ORDER_STATUSES[order.status] ?? [];
                  const expanded = expandedId === order.id;
                  return [
                    <TableRow key={order.id}>
                      <TableCell>
                        <p className="font-medium">{order.orderNumber}</p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(order.createdAt)}</p>
                        {order.awbCode ? (
                          <p className="text-xs text-muted-foreground">
                            AWB: {order.awbCode}
                            {order.courierName ? ` · ${order.courierName}` : ""}
                          </p>
                        ) : null}
                        {order.trackingNumber && !order.awbCode ? (
                          <p className="text-xs text-muted-foreground">
                            Tracking: {order.trackingNumber}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{order.user?.name ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">{order.shippingMobile}</p>
                        {order.user?.email ? (
                          <p className="text-xs text-muted-foreground">{order.user.email}</p>
                        ) : null}
                      </TableCell>
                      <TableCell className="max-w-64">
                        <p className="text-sm">{order.shippingAddress}</p>
                        <p className="text-xs text-muted-foreground">
                          {order.city}, {order.state} {order.postcode}
                        </p>
                      </TableCell>
                      <TableCell>
                        <OrderStatusBadge status={order.status} />
                      </TableCell>
                      <TableCell>
                        <PaymentStatusBadge status={order.paymentStatus} />
                      </TableCell>
                      <TableCell className="text-right font-medium">{formatINR(order.total)}</TableCell>
                      <TableCell>
                        {nextStatuses.length === 0 ? (
                          <span className="text-xs text-muted-foreground">Final</span>
                        ) : (
                          <Select
                            aria-label={`Change status of ${order.orderNumber}`}
                            value=""
                            disabled={updatingId === order.id}
                            placeholder={updatingId === order.id ? "Saving…" : "Change status"}
                            onChange={(event) => {
                              const value = event.target.value as OrderStatus;
                              if (value) void handleStatusChange(order, value);
                            }}
                            options={nextStatuses.map((status) => ({
                              value: status,
                              label: status.replaceAll("_", " "),
                            }))}
                          />
                        )}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setExpandedId(expanded ? null : order.id)}
                          aria-expanded={expanded}
                        >
                          {expanded ? "Hide items" : "Items"}
                        </Button>
                      </TableCell>
                    </TableRow>,
                    expanded ? (
                      <TableRow key={`${order.id}-items`} className="bg-muted/40 hover:bg-muted/40">
                        <TableCell colSpan={8}>
                          <ul className="space-y-1 text-sm">
                            {order.items.map((item) => {
                              const variantLabel = [item.color, item.size]
                                .filter(Boolean)
                                .join(" / ");
                              return (
                                <li key={item.id} className="flex justify-between gap-4">
                                  <span>
                                    {item.title}
                                    {variantLabel ? ` — ${variantLabel}` : ""}
                                    {item.sku ? ` (${item.sku})` : ""} × {item.quantity}
                                  </span>
                                  <span>{formatINR(item.price * item.quantity)}</span>
                                </li>
                              );
                            })}
                          </ul>
                          <p className="mt-2 text-xs text-muted-foreground">
                            Subtotal {formatINR(order.subtotal)} · Shipping{" "}
                            {formatINR(order.shippingCost)}
                          </p>
                        </TableCell>
                      </TableRow>
                    ) : null,
                  ];
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
