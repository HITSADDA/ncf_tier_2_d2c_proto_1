import { Router, type Request, type Response } from "express";
import { Prisma } from "@prisma/client";
import { CreateProductSchema, UpdateVariantStockSchema } from "@ncf/shared-types";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { destroyImage } from "../services/media.service";
import { routeParam } from "../utils/params";

const router = Router();

interface VariantInput {
  sku: string;
  color: string;
  size: string;
  price: number;
  stock?: number;
  weightGrams?: number;
}
interface ImageInput {
  url: string;
  publicId?: string;
  sortOrder?: number;
}
interface ProductInput {
  name: string;
  slug: string;
  description?: string;
  categoryId: string;
  gender: string;
  fashionType?: string;
  basePrice: number;
  sortOrder?: number;
  isActive?: boolean;
  variants?: VariantInput[];
  images?: ImageInput[];
}

function serializeProduct(p: {
  basePrice: Prisma.Decimal;
  variants?: { price: Prisma.Decimal }[];
  [k: string]: unknown;
}) {
  return {
    ...p,
    basePrice: Number(p.basePrice),
    variants: p.variants?.map((v) => ({ ...v, price: Number(v.price) })),
  };
}

/** GET /api/admin/products — all products incl. inactive, newest first. */
router.get("/", async (_req: Request, res: Response) => {
  const products = await prisma.product.findMany({
    include: { category: true, variants: true, images: { orderBy: { sortOrder: "asc" } } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  res.json(products.map(serializeProduct));
});

/** GET /api/admin/products/:id */
router.get("/:id", async (req: Request, res: Response) => {
  const product = await prisma.product.findUnique({
    where: { id: routeParam(req, "id") },
    include: { category: true, variants: true, images: { orderBy: { sortOrder: "asc" } } },
  });
  if (!product) throw new ApiError(404, "Product not found");
  res.json(serializeProduct(product));
});

/** POST /api/admin/products — create with nested variants + images. */
router.post("/", async (req: Request, res: Response) => {
  const parsed = CreateProductSchema.parse(req.body) as ProductInput;
  const category = await prisma.category.findUnique({ where: { id: parsed.categoryId } });
  if (!category) throw new ApiError(400, "Category not found");
  const product = await prisma.product.create({
    data: {
      name: parsed.name,
      slug: parsed.slug,
      description: parsed.description ?? null,
      categoryId: parsed.categoryId,
      gender: parsed.gender as "MEN" | "WOMEN" | "UNISEX",
      fashionType: parsed.fashionType ?? null,
      basePrice: new Prisma.Decimal(parsed.basePrice),
      sortOrder: parsed.sortOrder ?? 0,
      isActive: parsed.isActive ?? true,
      variants: parsed.variants?.length
        ? {
            create: parsed.variants.map((v) => ({
              sku: v.sku,
              color: v.color,
              size: v.size,
              price: new Prisma.Decimal(v.price),
              stock: v.stock ?? 0,
              weightGrams: v.weightGrams ?? 500,
            })),
          }
        : undefined,
      images: parsed.images?.length
        ? {
            create: parsed.images.map((img, i) => ({
              url: img.url,
              publicId: img.publicId ?? null,
              sortOrder: img.sortOrder ?? i,
            })),
          }
        : undefined,
    },
    include: { category: true, variants: true, images: true },
  });
  res.status(201).json(serializeProduct(product));
});

/** PATCH /api/admin/products/:id — partial update (fields + nested variants/images replace). */
router.patch("/:id", async (req: Request, res: Response) => {
  const existing = await prisma.product.findUnique({ where: { id: routeParam(req, "id") } });
  if (!existing) throw new ApiError(404, "Product not found");
  const parsed = CreateProductSchema.partial().parse(req.body) as Partial<ProductInput>;
  if (parsed.categoryId) {
    const category = await prisma.category.findUnique({ where: { id: parsed.categoryId } });
    if (!category) throw new ApiError(400, "Category not found");
  }
  const product = await prisma.$transaction(async (tx) => {
    if (parsed.variants) {
      await tx.productVariant.deleteMany({ where: { productId: existing.id } });
    }
    if (parsed.images) {
      await tx.productImage.deleteMany({ where: { productId: existing.id } });
    }
    return tx.product.update({
      where: { id: existing.id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.slug !== undefined ? { slug: parsed.slug } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description } : {}),
        ...(parsed.categoryId !== undefined ? { categoryId: parsed.categoryId } : {}),
        ...(parsed.gender !== undefined ? { gender: parsed.gender as "MEN" | "WOMEN" | "UNISEX" } : {}),
        ...(parsed.fashionType !== undefined ? { fashionType: parsed.fashionType } : {}),
        ...(parsed.basePrice !== undefined ? { basePrice: new Prisma.Decimal(parsed.basePrice) } : {}),
        ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
        ...(parsed.variants
          ? {
              variants: {
                create: parsed.variants.map((v) => ({
                  sku: v.sku,
                  color: v.color,
                  size: v.size,
                  price: new Prisma.Decimal(v.price),
                  stock: v.stock ?? 0,
                  weightGrams: v.weightGrams ?? 500,
                })),
              },
            }
          : {}),
        ...(parsed.images
          ? {
              images: {
                create: parsed.images.map((img, i) => ({
                  url: img.url,
                  publicId: img.publicId ?? null,
                  sortOrder: img.sortOrder ?? i,
                })),
              },
            }
          : {}),
      },
      include: { category: true, variants: true, images: true },
    });
  });
  res.json(serializeProduct(product));
});

/** DELETE /api/admin/products/:id — cascades variants/images; destroys Cloudinary images. */
router.delete("/:id", async (req: Request, res: Response) => {
  const product = await prisma.product.findUnique({
    where: { id: routeParam(req, "id") },
    include: { images: true },
  });
  if (!product) throw new ApiError(404, "Product not found");
  await prisma.product.delete({ where: { id: routeParam(req, "id") } });
  for (const img of product.images) {
    if (img.publicId) {
      await destroyImage(img.publicId).catch((e) => console.error("[media] destroy failed:", e));
    }
  }
  res.json({ ok: true });
});

/** PATCH /api/admin/products/variants/:variantId/stock — set absolute stock. */
router.patch("/variants/:variantId/stock", async (req: Request, res: Response) => {
  const parsed = UpdateVariantStockSchema.parse(req.body) as { stock?: number; quantity?: number };
  const stock = parsed.stock ?? parsed.quantity;
  if (stock === undefined || !Number.isInteger(stock) || stock < 0) {
    throw new ApiError(400, "stock must be a non-negative integer");
  }
  const variant = await prisma.productVariant.update({
    where: { id: routeParam(req, "variantId") },
    data: { stock },
  });
  res.json({ ...variant, price: Number(variant.price) });
});

/** DELETE /api/admin/products/images/:imageId — deletes the row and its Cloudinary image. */
router.delete("/images/:imageId", async (req: Request, res: Response) => {
  const image = await prisma.productImage.findUnique({ where: { id: routeParam(req, "imageId") } });
  if (!image) throw new ApiError(404, "Image not found");
  await prisma.productImage.delete({ where: { id: routeParam(req, "imageId") } });
  if (image.publicId) {
    await destroyImage(image.publicId).catch((e) => console.error("[media] destroy failed:", e));
  }
  res.json({ ok: true });
});

export default router;
