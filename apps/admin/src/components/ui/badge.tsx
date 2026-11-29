import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import type { OrderStatus, PaymentStatus } from "@/lib/types";

export type BadgeTone =
  | "default"
  | "secondary"
  | "destructive"
  | "outline"
  | "success"
  | "warning"
  | "info";

const toneClasses: Record<BadgeTone, string> = {
  default: "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80",
  secondary: "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
  destructive:
    "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",
  outline: "text-foreground",
  success: "border-transparent bg-emerald-600 text-white shadow",
  warning: "border-transparent bg-amber-500 text-white shadow",
  info: "border-transparent bg-sky-600 text-white shadow",
};

export interface BadgeProps extends HTMLAttributes<HTMLDivElement> {
  tone?: BadgeTone;
}

export function Badge({ className, tone = "default", ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  );
}

const orderStatusTone: Record<OrderStatus, BadgeTone> = {
  PENDING: "warning",
  CONFIRMED: "info",
  SHIPPING: "info",
  OUT_FOR_DELIVERY: "info",
  DELIVERED: "success",
  CANCELLED: "destructive",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={orderStatusTone[status]}>{status.replaceAll("_", " ")}</Badge>;
}

const paymentStatusTone: Partial<Record<PaymentStatus, BadgeTone>> = {
  CAPTURED: "success",
  FAILED: "destructive",
  REFUNDED: "secondary",
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={paymentStatusTone[status] ?? "secondary"}>{status}</Badge>;
}
