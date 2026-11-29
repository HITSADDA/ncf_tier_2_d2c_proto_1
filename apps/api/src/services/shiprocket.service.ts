import axios, { type AxiosError } from "axios";
import { env } from "../env";
import { redis } from "../lib/redis";

const BASE = "https://apiv2.shiprocket.in/v1/external";
const TOKEN_KEY = "shiprocket:auth:token";
const TOKEN_TTL_SECONDS = 820000; // ~9.5 days; Shiprocket tokens live ~10 days
const SERVICEABILITY_TTL_SECONDS = 86400; // 24h

export interface ServiceabilityResult {
  serviceable: boolean;
  estimatedDays: number | null;
  extraCost: number;
  courierName: string | null;
}

export interface ShiprocketOrderResult {
  orderId: number;
  shipmentId: number;
}

export interface ShiprocketAwbResult {
  awbCode: string;
  courierName: string | null;
  trackingUrl: string | null;
}

interface CourierOption {
  courier_name: string;
  rate: number;
  etd: string;
}

function isAxios401(err: unknown): boolean {
  return axios.isAxiosError(err) && err.response?.status === 401;
}

async function login(): Promise<string> {
  const { data } = await axios.post<{ token: string }>(`${BASE}/auth/login`, {
    email: env.SHIPROCKET_EMAIL,
    password: env.SHIPROCKET_PASSWORD,
  });
  const token = data.token;
  if (!token) throw new Error("Shiprocket login returned no token");
  await redis.set(TOKEN_KEY, token, "EX", TOKEN_TTL_SECONDS);
  return token;
}

/** Cached Shiprocket auth token; refreshes on a miss. */
export async function getAuthToken(): Promise<string> {
  const cached = await redis.get(TOKEN_KEY);
  if (cached) return cached;
  return login();
}

async function invalidateToken(): Promise<void> {
  await redis.del(TOKEN_KEY);
}

/** GET with one automatic retry after a 401 (stale cached token). */
async function authedGet<T>(path: string, params: Record<string, string | number>): Promise<T> {
  let token = await getAuthToken();
  try {
    const { data } = await axios.get<T>(`${BASE}${path}`, {
      params,
      headers: { Authorization: `Bearer ${token}` },
    });
    return data;
  } catch (err) {
    if (isAxios401(err)) {
      await invalidateToken();
      token = await login();
      const { data } = await axios.get<T>(`${BASE}${path}`, {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      return data;
    }
    throw err;
  }
}

/** POST with one automatic retry after a 401 (stale cached token). */
async function authedPost<T>(path: string, body: Record<string, unknown>): Promise<T> {
  let token = await getAuthToken();
  try {
    const { data } = await axios.post<T>(`${BASE}${path}`, body, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return data;
  } catch (err) {
    if (isAxios401(err)) {
      await invalidateToken();
      token = await login();
      const { data } = await axios.post<T>(`${BASE}${path}`, body, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return data;
    }
    throw err;
  }
}

/** Round weight up to the nearest 500 g slab (min 500 g). */
export function weightSlab(weightGrams: number): number {
  return Math.max(500, Math.ceil(weightGrams / 500) * 500);
}

function parseEtdDays(etd: string): number | null {
  const m = etd.match(/(\d+)/);
  return m ? Number(m[1]) : null;
}

/**
 * Check delivery serviceability for a postcode. Result is cached in
 * Redis for 24 h keyed by pickup postcode, delivery postcode and slab.
 * Cheapest courier wins on cost; its ETD is reported as estimatedDays.
 */
export async function checkServiceability(postcode: string, weightGrams: number): Promise<ServiceabilityResult> {
  const slab = weightSlab(weightGrams);
  const key = `shiprocket:serviceability:${env.SHIPROCKET_PICKUP_POSTCODE}:${postcode}:${slab}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached) as ServiceabilityResult;

  const data = await authedGet<{
    data?: { available_courier_companies?: CourierOption[] };
    available_courier_companies?: CourierOption[];
  }>("/courier/serviceability/", {
    pickup_postcode: env.SHIPROCKET_PICKUP_POSTCODE,
    delivery_postcode: postcode,
    weight: slab / 1000,
    cod: 0,
  });

  const couriers = data.data?.available_courier_companies ?? data.available_courier_companies ?? [];
  let result: ServiceabilityResult;
  if (couriers.length === 0) {
    result = { serviceable: false, estimatedDays: null, extraCost: 0, courierName: null };
  } else {
    const cheapest = [...couriers].sort((a, b) => a.rate - b.rate)[0];
    const fastest = [...couriers].sort(
      (a, b) => (parseEtdDays(a.etd) ?? Number.MAX_SAFE_INTEGER) - (parseEtdDays(b.etd) ?? Number.MAX_SAFE_INTEGER),
    )[0];
    result = {
      serviceable: true,
      estimatedDays: parseEtdDays(cheapest.etd) ?? parseEtdDays(fastest.etd),
      extraCost: Math.round(cheapest.rate * 100) / 100,
      courierName: cheapest.courier_name,
    };
  }
  await redis.set(key, JSON.stringify(result), "EX", SERVICEABILITY_TTL_SECONDS);
  return result;
}

/** Create an ad-hoc Shiprocket order when an order is CONFIRMED. */
export async function createShiprocketOrder(input: {
  orderId: string;
  orderDate: string;
  pickupLocation: string;
  billingCustomerName: string;
  billingAddress: string;
  billingCity: string;
  billingPincode: string;
  billingState: string;
  billingCountry: string;
  billingPhone: string;
  shippingIsBilling: boolean;
  orderItems: { name: string; sku: string; units: number; sellingPrice: number }[];
  paymentMethod: string;
  subTotal: number;
  length: number;
  breadth: number;
  height: number;
  weight: number;
}): Promise<ShiprocketOrderResult> {
  const data = await authedPost<{
    order_id?: number;
    shipment_id?: number;
  }>("/orders/create/adhoc", {
    order_id: input.orderId,
    order_date: input.orderDate,
    pickup_location: input.pickupLocation,
    billing_customer_name: input.billingCustomerName,
    billing_address: input.billingAddress,
    billing_city: input.billingCity,
    billing_pincode: input.billingPincode,
    billing_state: input.billingState,
    billing_country: input.billingCountry,
    billing_phone: input.billingPhone,
    shipping_is_billing: input.shippingIsBilling,
    order_items: input.orderItems.map((i) => ({
      name: i.name,
      sku: i.sku,
      units: i.units,
      selling_price: i.sellingPrice,
    })),
    payment_method: input.paymentMethod,
    sub_total: input.subTotal,
    length: input.length,
    breadth: input.breadth,
    height: input.height,
    weight: input.weight,
  });
  if (!data.order_id || !data.shipment_id) {
    throw new Error("Shiprocket order creation returned no order/shipment id");
  }
  return { orderId: data.order_id, shipmentId: data.shipment_id };
}

/** Assign an AWB when an order moves to SHIPPING. */
export async function assignAwb(shipmentId: string, courierId?: number): Promise<ShiprocketAwbResult> {
  const data = await authedPost<{
    awb_code?: string;
    courier_name?: string;
    response?: { data?: { awb_code?: string; courier_name?: string; awb_assign_error?: string } };
  }>("/courier/assign/awb", {
    shipment_id: Number(shipmentId),
    ...(courierId ? { courier_id: courierId } : {}),
  });
  const awb = data.awb_code ?? data.response?.data?.awb_code;
  if (!awb) throw new Error("Shiprocket AWB assignment returned no AWB code");
  const courierName = data.courier_name ?? data.response?.data?.courier_name ?? null;
  return {
    awbCode: awb,
    courierName,
    trackingUrl: `https://shiprocket.co/tracking/${awb}`,
  };
}

export function shiprocketErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const e = err as AxiosError<{ message?: string }>;
    return e.response?.data?.message ?? e.message ?? "Shiprocket request failed";
  }
  return err instanceof Error ? err.message : "Shiprocket request failed";
}

export default { getAuthToken, checkServiceability, createShiprocketOrder, assignAwb, weightSlab };
