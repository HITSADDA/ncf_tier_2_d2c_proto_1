"use server";

import { revalidatePath } from "next/cache";
import {
  CategorySchema,
  CreateProductSchema,
  HeroBannerSchema,
  UpdateCategorySchema,
  UpdateOrderStatusSchema,
  UpdateProductSchema,
  UpdateVariantStockSchema,
  type OrderStatus,
} from "@ncf/shared-types";
import { ApiError, apiFetch } from "@/lib/api";
import {
  ORDER_STATUSES,
  type ActionResult,
  type CategoryFormInput,
  type HeroFormInput,
  type ProductFormInput,
} from "@/lib/types";

function toActionResult(error: unknown): ActionResult {
  if (error instanceof ApiError) return { ok: false, error: error.message };
  if (error instanceof Error) return { ok: false, error: error.message };
  return { ok: false, error: "Something went wrong. Try again." };
}

function firstIssue(error: unknown): string {
  if (error !== null && typeof error === "object" && "issues" in error) {
    const issues = (error as { issues?: Array<{ message?: string }> }).issues;
    const message = issues?.[0]?.message;
    if (message) return message;
  }
  return "Invalid data.";
}

function revalidateAdmin(paths: string[]): void {
  for (const path of paths) revalidatePath(path);
}

/* ------------------------------- Orders ------------------------------- */

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<ActionResult> {
  if (!ORDER_STATUSES.includes(status)) {
    return { ok: false, error: `Unknown order status: ${status}.` };
  }
  try {
    const parsed = UpdateOrderStatusSchema.parse({ status });
    await apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
      method: "PATCH",
      body: parsed,
    });
    revalidateAdmin(["/orders", "/"]);
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

/* --------------------------- Products & stock -------------------------- */

export async function updateProductSortOrder(
  productId: string,
  sortOrder: number,
): Promise<ActionResult> {
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    return { ok: false, error: "Sort order must be a whole number of 0 or more." };
  }
  try {
    await apiFetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
      method: "PATCH",
      body: { sortOrder },
    });
    revalidateAdmin(["/stock", "/"]);
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

/**
 * PATCH /api/admin/products/variants/:variantId/stock — sets absolute stock.
 * The body carries the variant id too, per the shared UpdateVariantStockSchema.
 */
export async function updateVariantStock(
  _productId: string,
  variantId: string,
  stock: number,
): Promise<ActionResult> {
  const parsed = UpdateVariantStockSchema.safeParse({ variantId, stock });
  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
  }
  try {
    await apiFetch(
      `/api/admin/products/variants/${encodeURIComponent(variantId)}/stock`,
      { method: "PATCH", body: parsed.data },
    );
    revalidateAdmin(["/stock", "/"]);
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function saveProduct(input: ProductFormInput): Promise<ActionResult> {
  const { id, ...payload } = input;
  // The API route builds `new Prisma.Decimal(variant.price)` for every
  // variant, so a missing variant price must fall back to the base price
  // here rather than being sent as undefined.
  const normalised = {
    ...payload,
    variants: payload.variants.map((variant) => ({
      ...variant,
      // An untouched SKU field submits as "" — the schema wants it omitted.
      sku: variant.sku?.trim() ? variant.sku : undefined,
      price: variant.price ?? payload.basePrice,
    })),
  };
  const parsed = id
    ? UpdateProductSchema.safeParse(normalised)
    : CreateProductSchema.safeParse(normalised);
  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
  }
  try {
    if (id) {
      await apiFetch(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: parsed.data,
      });
    } else {
      await apiFetch("/api/admin/products", { method: "POST", body: parsed.data });
    }
    revalidateAdmin(["/stock", "/"]);
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function deleteProduct(productId: string): Promise<ActionResult> {
  try {
    await apiFetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
      method: "DELETE",
    });
    revalidateAdmin(["/stock", "/"]);
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

/* ----------------------------- Categories ------------------------------ */

export async function saveCategory(input: CategoryFormInput): Promise<ActionResult> {
  const { id, ...payload } = input;
  const parsed = id
    ? UpdateCategorySchema.safeParse(payload)
    : CategorySchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
  }
  try {
    if (id) {
      await apiFetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: parsed.data,
      });
    } else {
      await apiFetch("/api/admin/categories", { method: "POST", body: parsed.data });
    }
    revalidateAdmin(["/categories", "/stock"]);
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function deleteCategory(categoryId: string): Promise<ActionResult> {
  try {
    await apiFetch(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
      method: "DELETE",
    });
    revalidateAdmin(["/categories", "/stock"]);
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}

/* -------------------------------- Heroes ------------------------------- */

/**
 * PUT /api/admin/heroes/:pageSlug upserts the banner for the page. The
 * shared HeroBannerSchema requires ctaText, ctaLink and the Cloudinary
 * publicId, so all three must be present in the form.
 */
export async function saveHero(
  pageSlug: string,
  input: HeroFormInput,
): Promise<ActionResult> {
  const parsed = HeroBannerSchema.safeParse({ ...input, pageSlug, sortOrder: 0 });
  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
  }
  try {
    await apiFetch(`/api/admin/heroes/${encodeURIComponent(pageSlug)}`, {
      method: "PUT",
      body: parsed.data,
    });
    revalidateAdmin([`/heroes?page=${pageSlug}`, "/heroes", "/"]);
    return { ok: true };
  } catch (error) {
    return toActionResult(error);
  }
}
