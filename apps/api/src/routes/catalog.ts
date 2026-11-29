import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { routeParam } from "../utils/params";

const router = Router();

/** GET /api/categories — all categories, sortOrder ASC. */
router.get("/", async (_req: Request, res: Response) => {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  res.json(categories);
});

/** GET /api/heroes/:pageSlug — active banners only, sortOrder ASC. */
const heroesRouter = Router();
heroesRouter.get("/:pageSlug", async (req: Request, res: Response) => {
  const banners = await prisma.heroBanner.findMany({
    where: { pageSlug: routeParam(req, "pageSlug"), isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  res.json(banners);
});

export { heroesRouter };
export default router;
