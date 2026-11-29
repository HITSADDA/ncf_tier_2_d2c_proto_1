import {
  GENDERS,
  HERO_PAGE_SLUGS,
  ORDER_STATUSES,
  ORDER_STATUS_FLOW,
  type CategoryDTO,
  type CategoryInput,
  type CreateProductInput,
  type Gender,
  type HeroBannerDTO,
  type HeroBannerInput,
  type HeroPageSlug,
  type OrderDTO,
  type OrderStatus,
  type PaymentStatus,
  type ProductDTO,
  type Role,
} from "@ncf/shared-types";

export type { Gender, HeroPageSlug, OrderStatus, PaymentStatus, Role };
export { GENDERS, HERO_PAGE_SLUGS, ORDER_STATUSES, ORDER_STATUS_FLOW };

/**
 * The only status moves the admin UI offers, taken straight from the shared
 * `ORDER_STATUS_FLOW` (CANCELLED is reachable from any non-terminal state).
 * The API is the final authority and may reject a move; this map keeps the
 * UI from offering dead ends.
 */
export const NEXT_ORDER_STATUSES: Record<OrderStatus, readonly OrderStatus[]> =
  ORDER_STATUS_FLOW;

/** Admin-panel roles. CUSTOMER accounts exist in the API but can never sign in here. */
export const ADMIN_ROLES: Role[] = ["SUPER_ADMIN", "STAFF"];

/* ------------------------------------------------------------------ */
/* Admin view models — shared DTOs plus the extra fields the admin     */
/* API routes actually return (Prisma includes, Shiprocket fields).    */
/* ------------------------------------------------------------------ */

/** Order items as the admin list route returns them (Prisma OrderItem rows). */
export interface AdminOrderItem {
  id: string;
  variantId: string;
  /** Product name snapshot stored on the item row. */
  title: string;
  /** Unit price in INR (Decimal serialised to a number by the API). */
  price: number;
  quantity: number;
  /** Joined from the variant on the detail route; absent on the list route. */
  sku?: string | null;
  color?: string | null;
  size?: string | null;
  /** Line total / image, present on the shared OrderItemDTO shape. */
  lineTotal?: number | null;
  imageUrl?: string | null;
}

export interface AdminOrder extends Omit<OrderDTO, "items"> {
  items: AdminOrderItem[];
  /** Customer account the order belongs to (included by the admin route). */
  user: {
    id: string;
    email: string;
    name: string | null;
    mobile: string | null;
  } | null;
  payment: {
    id: string;
    amount: number;
    status: PaymentStatus;
  } | null;
  /** Shiprocket AWB code, assigned when the order moves to SHIPPING. */
  awbCode?: string | null;
  trackingUrl?: string | null;
  shiprocketOrderId?: string | null;
  shiprocketShipmentId?: string | null;
}

export type AdminProduct = ProductDTO;

export interface AdminCategory extends CategoryDTO {
  /** Product count, included by the admin list route via `_count`. */
  _count?: { products: number };
}

export type AdminHero = HeroBannerDTO;

/** One row of GET /api/admin/payments/monthly. */
export interface MonthlyPayment {
  /** "YYYY-MM". */
  month: string;
  /** Sum of CAPTURED payments in the month. */
  totalRevenue: number;
  /** Number of CAPTURED payments in the month. */
  capturedCount: number;
  /** Sum of REFUNDED payments in the month. */
  refundedAmount: number;
}

export interface CloudinarySignature {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder?: string;
}

/** Result shape returned by every server action in this app. */
export interface ActionResult {
  ok: boolean;
  error?: string;
}

/* ------------------------------------------------------------------ */
/* Form inputs — shared Zod input types plus the record id when editing */
/* ------------------------------------------------------------------ */

/** CreateProductInput, plus the existing id when editing (the API ignores it on write). */
export type ProductFormInput = CreateProductInput & { id?: string };

export type CategoryFormInput = CategoryInput & { id?: string };

export type HeroFormInput = HeroBannerInput;
