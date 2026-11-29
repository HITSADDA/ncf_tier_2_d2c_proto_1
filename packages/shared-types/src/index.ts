/**
 * @ncf/shared-types — shared types and Zod schemas for the Tier 2 D2C monorepo.
 *
 * Package name: `@ncf/shared-types` (chosen once, used consistently everywhere).
 * Import it in apps as:
 *   import { LoginSchema, type CreateOrderInput } from "@ncf/shared-types";
 *
 * Conventions:
 * - Money is in Indian rupees (INR) as a plain number (e.g. 1299 = Rs 1,299),
 *   unless a field name says otherwise. Prices are never stored as strings.
 * - IDs are opaque strings (Prisma `cuid()` in the API). Do not assume UUID format.
 * - Every Zod schema has a matching `z.infer` type exported alongside it
 *   (e.g. `LoginSchema` -> `LoginInput`). DTO types describe what the API
 *   returns; input types describe what callers send.
 * - No placeholders: every schema below is complete and usable as written.
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// Shared patterns
// ---------------------------------------------------------------------------

/** URL-safe slug: lowercase letters, digits and single hyphens, e.g. `oversized-tee`. */
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Indian 6-digit PIN code, e.g. `342001`. */
export const postcodePattern = /^[1-9][0-9]{5}$/;

/** Optional leading `+`, then 10-15 digits (Indian mobile or international). */
export const mobilePattern = /^\+?[0-9]{10,15}$/;

export const slugSchema = z
  .string()
  .min(2, "Slug must be at least 2 characters")
  .max(120, "Slug must be at most 120 characters")
  .regex(slugPattern, "Slug must be lowercase letters, digits and hyphens only");

export const postcodeSchema = z
  .string()
  .regex(postcodePattern, "Postcode must be a valid 6-digit Indian PIN code");

export const mobileSchema = z
  .string()
  .regex(mobilePattern, "Mobile must be 10-15 digits, optionally starting with +");

export const imageUrlSchema = z.string().url("Image URL must be a valid URL").max(2048);

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------
// Each enum is defined three ways, kept in sync:
//  1. a Zod enum (runtime validation, the source of truth for allowed values),
//  2. a TypeScript union type inferred from it,
//  3. a readonly tuple / const object for iteration and Prisma mapping.

export const RoleEnum = z.enum(["SUPER_ADMIN", "STAFF", "CUSTOMER"]);
export type Role = z.infer<typeof RoleEnum>;
export const ROLES = RoleEnum.options;
export const Role = {
  SUPER_ADMIN: "SUPER_ADMIN",
  STAFF: "STAFF",
  CUSTOMER: "CUSTOMER",
} as const satisfies Record<Role, Role>;

export const OrderStatusEnum = z.enum([
  "PENDING",
  "CONFIRMED",
  "SHIPPING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);
export type OrderStatus = z.infer<typeof OrderStatusEnum>;
export const ORDER_STATUSES = OrderStatusEnum.options;
export const OrderStatus = {
  PENDING: "PENDING",
  CONFIRMED: "CONFIRMED",
  SHIPPING: "SHIPPING",
  OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
} as const satisfies Record<OrderStatus, OrderStatus>;

/** Terminal order states — no further transitions are allowed from these. */
export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = ["DELIVERED", "CANCELLED"];

/** Forward-only order progression (CANCELLED is reachable from any non-terminal state). */
export const ORDER_STATUS_FLOW: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPING", "CANCELLED"],
  SHIPPING: ["OUT_FOR_DELIVERY", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const GenderEnum = z.enum(["MEN", "WOMEN", "UNISEX", "KIDS"]);
export type Gender = z.infer<typeof GenderEnum>;
export const GENDERS = GenderEnum.options;
export const Gender = {
  MEN: "MEN",
  WOMEN: "WOMEN",
  UNISEX: "UNISEX",
  KIDS: "KIDS",
} as const satisfies Record<Gender, Gender>;

export const PaymentStatusEnum = z.enum(["CAPTURED", "FAILED", "REFUNDED"]);
export type PaymentStatus = z.infer<typeof PaymentStatusEnum>;
export const PAYMENT_STATUSES = PaymentStatusEnum.options;
export const PaymentStatus = {
  CAPTURED: "CAPTURED",
  FAILED: "FAILED",
  REFUNDED: "REFUNDED",
} as const satisfies Record<PaymentStatus, PaymentStatus>;

/** Hero-banner placement. One banner set per page slug. */
export const HeroPageSlugEnum = z.enum(["home", "men", "women", "kids"]);
export type HeroPageSlug = z.infer<typeof HeroPageSlugEnum>;
export const HERO_PAGE_SLUGS = HeroPageSlugEnum.options;

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const LoginSchema = z.object({
  email: z.string().email("Enter a valid email address").max(254),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  /**
   * When true, the API rejects CUSTOMER accounts (403) — used by the admin
   * dashboard sign-in so customers can never enter the admin panel.
   */
  requireAdminPanelAccess: z.boolean().default(false),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Enter a valid email address").max(254),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  mobile: mobileSchema.optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(8, "Current password must be at least 8 characters"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "New password must contain at least one letter")
    .regex(/[0-9]/, "New password must contain at least one number"),
});
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

// ---------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------

export const AddressSchema = z.object({
  id: z.string().min(1).optional(),
  label: z.string().trim().min(1).max(60).optional(),
  addressLine1: z.string().trim().min(3, "Address line 1 is required").max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, "City is required").max(100),
  state: z.string().trim().min(2, "State is required").max(100),
  postcode: postcodeSchema,
  mobile: mobileSchema,
  isDefault: z.boolean().default(false),
});
export type AddressInput = z.infer<typeof AddressSchema>;

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export const CategorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters").max(100),
  slug: slugSchema,
  description: z.string().trim().max(1000).optional(),
  parentId: z.string().min(1).nullable().optional(),
  imageUrl: imageUrlSchema.optional(),
  sortOrder: z.number().int("Sort order must be a whole number").min(0).default(0),
  isActive: z.boolean().default(true),
});
export type CategoryInput = z.infer<typeof CategorySchema>;

export const UpdateCategorySchema = CategorySchema.partial();
export type UpdateCategoryInput = z.infer<typeof UpdateCategorySchema>;

// ---------------------------------------------------------------------------
// Products & variants
// ---------------------------------------------------------------------------

export const ProductImageSchema = z.object({
  url: imageUrlSchema,
  /** Cloudinary public ID, used to delete/replace the image. */
  publicId: z.string().trim().min(1).max(300).optional(),
  alt: z.string().trim().max(200).optional(),
});
export type ProductImageInput = z.infer<typeof ProductImageSchema>;

export const ProductVariantSchema = z.object({
  color: z.string().trim().min(1, "Colour is required").max(60),
  size: z.string().trim().min(1, "Size is required").max(20),
  /** Variant price in INR. Falls back to the product base price when omitted. */
  price: z.number().positive("Variant price must be greater than 0").max(1_000_000).optional(),
  stock: z.number().int("Stock must be a whole number").min(0, "Stock cannot be negative"),
  /** Shipping weight in grams; used by Shiprocket rate checks. */
  weightGrams: z.number().int("Weight must be a whole number of grams").positive("Weight must be greater than 0"),
  /** Merchant SKU, unique per variant. Generated server-side when omitted. */
  sku: z.string().trim().min(1).max(80).optional(),
});
export type ProductVariantInput = z.infer<typeof ProductVariantSchema>;

export const CreateProductSchema = z.object({
  name: z.string().trim().min(2, "Product name must be at least 2 characters").max(200),
  slug: slugSchema,
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(5000),
  categoryId: z.string().min(1, "Category is required"),
  gender: GenderEnum,
  /** Free-form fashion type, e.g. `oversized-tee`, `kurti`, `sneakers`. */
  fashionType: z.string().trim().min(2, "Fashion type is required").max(80),
  /** Base price in INR; a variant may override it with its own price. */
  basePrice: z.number().positive("Base price must be greater than 0").max(1_000_000),
  sortOrder: z.number().int("Sort order must be a whole number").min(0).default(0),
  images: z.array(ProductImageSchema).min(1, "At least one image is required").max(10),
  variants: z.array(ProductVariantSchema).min(1, "At least one variant is required").max(200),
  isActive: z.boolean().default(true),
});
export type CreateProductInput = z.infer<typeof CreateProductSchema>;

export const UpdateProductSchema = CreateProductSchema.partial().omit({ slug: true }).extend({
  slug: slugSchema.optional(),
});
export type UpdateProductInput = z.infer<typeof UpdateProductSchema>;

export const UpdateVariantStockSchema = z.object({
  variantId: z.string().min(1, "Variant ID is required"),
  stock: z.number().int("Stock must be a whole number").min(0, "Stock cannot be negative"),
});
export type UpdateVariantStockInput = z.infer<typeof UpdateVariantStockSchema>;

// ---------------------------------------------------------------------------
// Hero banners
// ---------------------------------------------------------------------------

export const HeroBannerSchema = z.object({
  pageSlug: HeroPageSlugEnum,
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(120),
  subtitle: z.string().trim().max(300).optional(),
  ctaText: z.string().trim().min(1, "CTA text is required").max(60),
  ctaLink: z.string().trim().min(1, "CTA link is required").max(500),
  imageUrl: imageUrlSchema,
  /** Cloudinary public ID, used to delete/replace the banner image. */
  publicId: z.string().trim().min(1).max(300),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int("Sort order must be a whole number").min(0).default(0),
});
export type HeroBannerInput = z.infer<typeof HeroBannerSchema>;

export const UpdateHeroBannerSchema = HeroBannerSchema.partial();
export type UpdateHeroBannerInput = z.infer<typeof UpdateHeroBannerSchema>;

// ---------------------------------------------------------------------------
// Orders & checkout
// ---------------------------------------------------------------------------

export const CreateOrderItemSchema = z.object({
  variantId: z.string().min(1, "Variant ID is required"),
  quantity: z.number().int("Quantity must be a whole number").min(1, "Quantity must be at least 1").max(99),
});
export type CreateOrderItemInput = z.infer<typeof CreateOrderItemSchema>;

export const CreateOrderSchema = z.object({
  items: z.array(CreateOrderItemSchema).min(1, "At least one item is required").max(50),
  shippingMobile: mobileSchema,
  /**
   * Full formatted shipping address as printed on the parcel
   * (e.g. "Flat 4, Sunrise Apartments, MG Road, Jaipur, Rajasthan 302001").
   * Stored as a snapshot on the order so later address edits do not rewrite history.
   */
  shippingAddress: z.string().trim().min(10, "Shipping address is required").max(500),
  postcode: postcodeSchema,
  city: z.string().trim().min(2, "City is required").max(100),
  state: z.string().trim().min(2, "State is required").max(100),
  addressLine1: z.string().trim().min(3, "Address line 1 is required").max(200),
  addressLine2: z.string().trim().max(200).optional(),
  /** Save this address to the customer's address book for next time. */
  saveAddress: z.boolean().default(false),
});
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

export const UpdateOrderStatusSchema = z.object({
  status: OrderStatusEnum,
  /** Optional admin/staff note recorded with the status change. */
  note: z.string().trim().max(500).optional(),
  /** Courier tracking / AWB number, required in practice once status is SHIPPING. */
  trackingNumber: z.string().trim().max(100).optional(),
});
export type UpdateOrderStatusInput = z.infer<typeof UpdateOrderStatusSchema>;

// ---------------------------------------------------------------------------
// Postcode / delivery check (Shiprocket)
// ---------------------------------------------------------------------------

export const PostcodeCheckRequestSchema = z.object({
  postcode: postcodeSchema,
  /** Total order weight in grams; defaults to a single-item estimate server-side. */
  weightGrams: z.number().int().positive().optional(),
});
export type PostcodeCheckRequestInput = z.infer<typeof PostcodeCheckRequestSchema>;

export const PostcodeCheckResponseSchema = z.object({
  serviceable: z.boolean(),
  /** Estimated delivery time in days, or null when not serviceable / unknown. */
  estimatedDays: z.number().int().min(0).nullable(),
  /** Extra delivery charge in INR on top of the standard shipping fee (0 when none). */
  extraCost: z.number().min(0),
  /** Courier name that will serve this postcode, or null when not serviceable. */
  courierName: z.string().nullable(),
});
export type PostcodeCheckResponse = z.infer<typeof PostcodeCheckResponseSchema>;

// ---------------------------------------------------------------------------
// DTOs — shapes the API returns
// ---------------------------------------------------------------------------

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  mobile: string | null;
  role: Role;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariantDTO {
  id: string;
  productId: string;
  color: string;
  size: string;
  price: number;
  stock: number;
  weightGrams: number;
  sku: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductImageDTO {
  id: string;
  url: string;
  publicId: string | null;
  alt: string | null;
  sortOrder: number;
}

export interface ProductDTO {
  id: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  category: CategoryDTO | null;
  gender: Gender;
  fashionType: string;
  basePrice: number;
  sortOrder: number;
  isActive: boolean;
  images: ProductImageDTO[];
  variants: ProductVariantDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemDTO {
  id: string;
  variantId: string;
  productName: string;
  color: string;
  size: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl: string | null;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  items: OrderItemDTO[];
  subtotal: number;
  shippingCost: number;
  total: number;
  shippingMobile: string;
  shippingAddress: string;
  postcode: string;
  city: string;
  state: string;
  trackingNumber: string | null;
  courierName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AddressDTO {
  id: string;
  userId: string;
  label: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postcode: string;
  mobile: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HeroBannerDTO {
  id: string;
  pageSlug: HeroPageSlug;
  title: string;
  subtitle: string | null;
  ctaText: string;
  ctaLink: string;
  imageUrl: string;
  publicId: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CartItemDTO {
  variantId: string;
  productId: string;
  productName: string;
  slug: string;
  color: string;
  size: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl: string | null;
  stock: number;
}

// ---------------------------------------------------------------------------
// API envelope helpers
// ---------------------------------------------------------------------------

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: string;
  details?: unknown;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(200).optional(),
  sortBy: z.string().trim().max(60).optional(),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});
export type PaginationQueryInput = z.infer<typeof PaginationQuerySchema>;
