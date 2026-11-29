import { Router, type Request, type Response } from "express";
import { CategorySchema } from "@ncf/shared-types";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { routeParam } from "../utils/params";

const router = Router();

interface CategoryInput {
  name: string;
  slug: string;
  description?: string;
  sortOrder?: number;
}

/** GET /api/admin/categories */
router.get("/", async (_req: Request, res: Response) => {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  res.json(categories);
});

/** POST /api/admin/categories */
router.post("/", async (req: Request, res: Response) => {
  const parsed = CategorySchema.parse(req.body) as CategoryInput;
  const category = await prisma.category.create({
    data: {
      name: parsed.name,
      slug: parsed.slug,
      description: parsed.description ?? null,
      sortOrder: parsed.sortOrder ?? 0,
    },
  });
  res.status(201).json(category);
});

/** PATCH /api/admin/categories/:id */
router.patch("/:id", async (req: Request, res: Response) => {
  const existing = await prisma.category.findUnique({ where: { id: routeParam(req, "id") } });
  if (!existing) throw new ApiError(404, "Category not found");
  const parsed = CategorySchema.partial().parse(req.body) as Partial<CategoryInput>;
  const category = await prisma.category.update({
    where: { id: routeParam(req, "id") },
    data: {
      ...(parsed.name !== undefined ? { name: parsed.name } : {}),
      ...(parsed.slug !== undefined ? { slug: parsed.slug } : {}),
      ...(parsed.description !== undefined ? { description: parsed.description } : {}),
      ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
    },
  });
  res.json(category);
});

/** DELETE /api/admin/categories/:id — blocked while products reference it (Restrict). */
router.delete("/:id", async (req: Request, res: Response) => {
  const existing = await prisma.category.findUnique({
    where: { id: routeParam(req, "id") },
    include: { _count: { select: { products: true } } },
  });
  if (!existing) throw new ApiError(404, "Category not found");
  if (existing._count.products > 0) {
    throw new ApiError(400, "Category still has products; move or delete them first");
  }
  await prisma.category.delete({ where: { id: routeParam(req, "id") } });
  res.json({ ok: true });
});

export default router;
