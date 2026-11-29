import { auth } from "@/auth";
import { getApiBase } from "@/lib/env";
import type {
  AdminCategory,
  AdminHero,
  AdminOrder,
  AdminProduct,
  CloudinarySignature,
  MonthlyPayment,
} from "@/lib/types";

/** Server-side API base. INTERNAL_API_URL wins; falls back to the public URL, then localhost:4000. */
export { getApiBase } from "@/lib/env";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function apiErrorMessage(status: number, body: unknown): string {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const message = record.message ?? record.error;
    if (typeof message === "string" && message.length > 0) {
      // Zod failures come back as { error: "Validation failed", details: [...] }.
      const details = record.details;
      if (Array.isArray(details) && details.length > 0) {
        const detailMessages = details
          .map((entry) => {
            if (typeof entry === "string") return entry;
            if (entry !== null && typeof entry === "object") {
              const detail = entry as Record<string, unknown>;
              const path = typeof detail.path === "string" ? `${detail.path}: ` : "";
              return typeof detail.message === "string" ? `${path}${detail.message}` : null;
            }
            return null;
          })
          .filter((entry): entry is string => entry !== null);
        if (detailMessages.length > 0) return detailMessages.join("; ");
      }
      return message;
    }
    const errors = record.errors;
    if (Array.isArray(errors) && errors.length > 0) {
      return errors
        .map((entry) => (typeof entry === "string" ? entry : JSON.stringify(entry)))
        .join("; ");
    }
  }
  if (status === 401) return "Your session expired. Sign in again.";
  if (status === 403) return "You do not have permission to do that.";
  if (status === 404) return "The requested resource was not found.";
  if (status >= 500) return "The API returned a server error. Try again in a moment.";
  return `Request failed with status ${status}.`;
}

/**
 * Server-side fetch against the API, authenticated with the signed-in admin's
 * API access token from the Auth.js session. Never called from the browser —
 * the token must never leave the server.
 */
export async function apiFetch<T>(
  path: string,
  init: Omit<RequestInit, "body"> & { body?: unknown } = {},
): Promise<T> {
  const session = await auth();
  const token = session?.apiAccessToken;
  if (!token) {
    throw new ApiError(401, "Your session expired. Sign in again.");
  }

  const { body, headers, ...rest } = init;
  const response = await fetch(`${getApiBase()}${path}`, {
    ...rest,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await response.text();
  const parsed: unknown = text.length > 0 ? safeJsonParse(text) : null;
  if (!response.ok) {
    throw new ApiError(response.status, apiErrorMessage(response.status, parsed));
  }
  return parsed as T;
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * The API may return a bare array, `{ data: [...] }`, or a named collection
 * key (`{ orders: [...] }`). Normalise all three to a plain array.
 */
export function unwrapList<T>(payload: unknown, keys: string[] = []): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload !== null && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.data)) return record.data as T[];
    if (Array.isArray(record.items)) return record.items as T[];
    for (const key of keys) {
      if (Array.isArray(record[key])) return record[key] as T[];
    }
  }
  return [];
}

/** `{ data: {...} }` or a bare object — normalise to the object itself. */
export function unwrapObject<T>(payload: unknown): T {
  if (payload !== null && typeof payload === "object" && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>;
    if (record.data !== null && typeof record.data === "object") {
      return record.data as T;
    }
  }
  return payload as T;
}

/* ------------------------- Typed API helpers ------------------------- */

export async function listAdminOrders(): Promise<AdminOrder[]> {
  const payload = await apiFetch<unknown>("/api/admin/orders");
  return unwrapList<AdminOrder>(payload, ["orders"]);
}

export async function listProducts(): Promise<AdminProduct[]> {
  const payload = await apiFetch<unknown>("/api/admin/products");
  return unwrapList<AdminProduct>(payload, ["products"]);
}

export async function listCategories(): Promise<AdminCategory[]> {
  const payload = await apiFetch<unknown>("/api/admin/categories");
  return unwrapList<AdminCategory>(payload, ["categories"]);
}

/**
 * GET /api/admin/heroes/:pageSlug returns an array of banners for the page
 * (usually one). The first banner, if any, is the page hero.
 */
export async function getHero(pageSlug: string): Promise<AdminHero | null> {
  const payload = await apiFetch<unknown>(
    `/api/admin/heroes/${encodeURIComponent(pageSlug)}`,
  );
  const heroes = unwrapList<AdminHero>(payload, ["heroes", "banners"]);
  if (heroes.length > 0) return heroes[0] ?? null;
  const hero = unwrapObject<AdminHero | null>(payload);
  return hero && typeof hero === "object" && "id" in hero ? hero : null;
}

export async function getMonthlyPayments(): Promise<MonthlyPayment[]> {
  const payload = await apiFetch<unknown>("/api/admin/payments/monthly");
  const rows = unwrapList<MonthlyPayment>(payload, ["payments", "months"]);
  return [...rows].sort((a, b) => a.month.localeCompare(b.month));
}

/** Ask the API to sign a Cloudinary upload. The secret stays on the API. */
export async function signCloudinaryUpload(folder: string): Promise<CloudinarySignature> {
  const payload = await apiFetch<unknown>("/api/media/sign", {
    method: "POST",
    body: { folder },
  });
  return unwrapObject<CloudinarySignature>(payload);
}
