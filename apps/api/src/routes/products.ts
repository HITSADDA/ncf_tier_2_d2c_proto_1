import { Router, type Request, type Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { routeParam } from "../utils/params";

const router = Router();

function serializeProduct(p: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryId: string;
  gender: string;
  fashionType: string | null;
  basePrice: Prisma.Decimal;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  category?: { id: string; name: string; slug: string };
  variants?: { id: string; sku: string; color: string; size: string; price: Prisma.Decimal; stock: number; weightGrams: number }[];
  images?: { id: string; url: string; publicId: string | null; sortOrder: number }[];
}) {
  return {
    ...p,
    basePrice: Number(p.basePrice),
    variants: p.variants?.map((v) => ({ ...v, price: Number(v.price) })),
  };
}

/**
 * GET /api/products — public catalogue.
 * Filters: category (slug), gender, color, fashion, search, sortOrder ASC.
 * Variants are filtered to in-stock only when a color filter is given;
 * the product list itself only includes active products.
 */
router.get("/", async (req: Request, res: Response) => {
  const { category, gender, color, fashion, search } = req.query;
  const where: Prisma.ProductWhereInput = { isActive: true };
  if (typeof category === "string" && category) {
    where.category = { slug: category };
  }
  if (typeof gender === "string" && gender) {
    where.gender = gender as Prisma.ProductWhereInput["gender"];
  }
  if (typeof fashion === "string" && fashion) {
    where.fashionType = { contains: fashion, mode: "insensitive" };
  }
  if (typeof search === "string" && search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }
  if (typeof color === "string" && color) {
    where.variants = { some: { color: { equals: color, mode: "insensitive" }, stock: { gt: 0 } } };
  }
  const products = await prisma.product.findMany({
    where,
    include: {
      category: { select: { id: true, name: true, slug: true } },
      variants: { orderBy: [{ color: "asc" }, { size: "asc" }] },
      images: { orderBy: { sortOrder: "asc" } },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  res.json(products.map(serializeProduct));
});

/** GET /api/products/:slug — single active product with variants + images. */
router.get("/:slug", async (req: Request, res: Response) => {
  const product = await prisma.product.findUnique({
    where: { slug: routeParam(req, "slug") },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      variants: { orderBy: [{ color: "asc" }, { size: "asc" }] },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!product || !product.isActive) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(serializeProduct(product));
});

export default router;
