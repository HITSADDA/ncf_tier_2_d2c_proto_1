import type { OrderStatus, PaymentStatus } from "@ncf/shared-types";
import type { ShippingDetails } from "./validation";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/* ------------------------------------------------------------------ types */

export interface ProductVariant {
  id: string;
  color: string;
  size: string;
  price: number;
  stock: number;
  sku?: string;
  weightGrams?: number;
  imageUrl?: string;
}

export interface Product {
  id: string;
  slug: string;
  title?: string;
  name?: string;
  description?: string;
  price?: number;
  category: string;
  gender?: string;
  fashion?: string;
  colors?: string[];
  images?: string[];
  imageUrl?: string;
  variants: ProductVariant[];
  sortOrder?: number;
  createdAt?: string;
}

export interface HeroBanner {
  id: string;
  title: string;
  subtitle?: string;
  ctaText?: string;
  ctaLink?: string;
  imageUrl?: string;
  imagePublicId?: string;
  placement?: string;
  active?: boolean;
  sortOrder?: number;
}

export interface ShippingCheckResult {
  deliverable: boolean;
  estimatedDays: number;
  shippingFee: number;
  courier?: string;
  message?: string;
}

export interface OrderItem {
  id?: string;
  variantId?: string;
  productId?: string;
  title?: string;
  color?: string;
  size?: string;
  price: number;
  quantity: number;
  imageUrl?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  totalAmount: number;
  total?: number;
  subtotal?: number;
  shippingFee?: number;
  items: OrderItem[];
  awbCode?: string;
  trackingUrl?: string;
  createdAt: string;
  shippingDetails?: ShippingDetails;
}

export interface CreateOrderPayload {
  items: { variantId: string; quantity: number }[];
  shippingDetails: ShippingDetails;
  shippingFee?: number;
}

export interface AuthUserResponse {
  id: string;
  name?: string;
  email: string;
  role?: string;
  accessToken?: string;
  token?: string;
}

/* ------------------------------------------------------- helpers / unwrap */

async function apiFetch<T>(
  path: string,
  init?: RequestInit & { token?: string },
): Promise<T> {
  const { token, ...requestInit } = init ?? {};
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((requestInit.headers as Record<string, string> | undefined) ?? {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...requestInit, headers });
  if (!res.ok) {
    let detail = "";
    try {
      const body = (await res.json()) as { message?: string; error?: string };
      detail = body.message ?? body.error ?? "";
    } catch {
      detail = "";
    }
    throw new Error(detail || `API request failed: ${res.status} ${path}`);
  }
  return (await res.json()) as T;
}

function pick<T>(json: unknown, keys: string[]): T | null {
  if (Array.isArray(json)) return json as unknown as T;
  if (json !== null && typeof json === "object") {
    const record = json as Record<string, unknown>;
    for (const key of keys) {
      if (record[key] !== undefined && record[key] !== null) {
        return record[key] as T;
      }
    }
  }
  return null;
}

function buildQuery(params: Record<string, string | string[] | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    if (Array.isArray(value)) {
      for (const v of value) search.append(key, v);
    } else {
      search.set(key, value);
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

/* ------------------------------------------------------------ product utils */

export function productTitle(product: Product): string {
  return product.title ?? product.name ?? "Product";
}

export function productPrice(product: Product): number {
  if (typeof product.price === "number") return product.price;
  const prices = product.variants.map((v) => v.price).filter((p) => Number.isFinite(p));
  return prices.length > 0 ? Math.min(...prices) : 0;
}

export function productImage(product: Product): string | undefined {
  if (product.images && product.images.length > 0) return product.images[0];
  return product.imageUrl;
}

export function productColors(product: Product): string[] {
  if (product.colors && product.colors.length > 0) return product.colors;
  return [...new Set(product.variants.map((v) => v.color).filter(Boolean))];
}

export function productTotalStock(product: Product): number {
  return product.variants.reduce((sum, v) => sum + (v.stock ?? 0), 0);
}

/* ------------------------------------------------------------------- calls */

export async function fetchProducts(
  params: Record<string, string | undefined> = {},
): Promise<Product[]> {
  const json = await apiFetch<unknown>(`/api/products${buildQuery(params)}`);
  const list = pick<Product[]>(json, ["products", "data", "items"]) ?? [];
  return Array.isArray(list) ? list : [];
}

export async function fetchProductBySlug(slug: string): Promise<Product> {
  const json = await apiFetch<unknown>(
    `/api/products/${encodeURIComponent(slug)}`,
  );
  const product = pick<Product>(json, ["product", "data"]) ?? (json as Product);
  if (!product || typeof product !== "object" || !("id" in product)) {
    throw new Error(`Product not found: ${slug}`);
  }
  return product;
}

export async function fetchHomeHero(): Promise<HeroBanner | null> {
  const json = await apiFetch<unknown>("/api/heroes/home");
  const hero = pick<HeroBanner | HeroBanner[]>(json, ["hero", "heroes", "data"]);
  if (Array.isArray(hero)) return hero[0] ?? null;
  if (hero && typeof hero === "object") return hero;
  if (json && typeof json === "object" && "title" in (json as Record<string, unknown>)) {
    return json as HeroBanner;
  }
  return null;
}

export async function checkShipping(
  postcode: string,
  token?: string,
): Promise<ShippingCheckResult> {
  const json = await apiFetch<unknown>(
    `/api/shipping/check/${encodeURIComponent(postcode.trim())}`,
    { token },
  );
  const record = (json ?? {}) as Record<string, unknown>;
  const estimatedDays = Number(
    record.estimatedDays ??
      record.estimatedDeliveryDays ??
      record.deliveryDays ??
      record.days ??
      0,
  );
  const shippingFee = Number(
    record.shippingFee ?? record.fee ?? record.shippingCharge ?? record.charge ?? 0,
  );
  const deliverable = Boolean(
    record.deliverable ?? record.serviceable ?? record.available ?? true,
  );
  return {
    deliverable,
    estimatedDays: Number.isFinite(estimatedDays) ? estimatedDays : 0,
    shippingFee: Number.isFinite(shippingFee) ? shippingFee : 0,
    courier:
      typeof record.courier === "string" ? record.courier : undefined,
    message:
      typeof record.message === "string" ? record.message : undefined,
  };
}

export async function fetchMyOrders(token: string): Promise<Order[]> {
  const json = await apiFetch<unknown>("/api/orders/my", { token });
  const list = pick<Order[]>(json, ["orders", "data", "items"]) ?? [];
  return Array.isArray(list) ? list : [];
}

export async function createOrder(
  token: string,
  payload: CreateOrderPayload,
): Promise<Order> {
  const json = await apiFetch<unknown>("/api/orders", {
    method: "POST",
    body: JSON.stringify(payload),
    token,
  });
  const order = pick<Order>(json, ["order", "data"]) ?? (json as Order);
  if (!order || typeof order !== "object" || !("orderNumber" in order)) {
    throw new Error("Order could not be created");
  }
  return order;
}

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthUserResponse> {
  const json = await apiFetch<unknown>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const user = pick<AuthUserResponse>(json, ["user", "data"]) ?? (json as AuthUserResponse);
  return user;
}
