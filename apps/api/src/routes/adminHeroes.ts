import { Router, type Request, type Response } from "express";
import { HeroBannerSchema } from "@ncf/shared-types";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { destroyImage } from "../services/media.service";
import { routeParam } from "../utils/params";

const router = Router();

interface HeroInput {
  pageSlug: string;
  title: string;
  subtitle?: string;
  ctaText?: string;
  ctaLink?: string;
  imageUrl: string;
  publicId?: string;
  isActive?: boolean;
  sortOrder?: number;
}

/** GET /api/admin/heroes — all banners, incl. inactive. */
router.get("/", async (_req: Request, res: Response) => {
  const banners = await prisma.heroBanner.findMany({
    orderBy: [{ pageSlug: "asc" }, { sortOrder: "asc" }],
  });
  res.json(banners);
});

/** GET /api/admin/heroes/:pageSlug */
router.get("/:pageSlug", async (req: Request, res: Response) => {
  const banners = await prisma.heroBanner.findMany({
    where: { pageSlug: routeParam(req, "pageSlug") },
    orderBy: { sortOrder: "asc" },
  });
  res.json(banners);
});

/** POST /api/admin/heroes — create a banner. */
router.post("/", async (req: Request, res: Response) => {
  const parsed = HeroBannerSchema.parse(req.body) as HeroInput;
  const banner = await prisma.heroBanner.create({
    data: {
      pageSlug: parsed.pageSlug,
      title: parsed.title,
      subtitle: parsed.subtitle ?? null,
      ctaText: parsed.ctaText ?? null,
      ctaLink: parsed.ctaLink ?? null,
      imageUrl: parsed.imageUrl,
      publicId: parsed.publicId ?? null,
      isActive: parsed.isActive ?? true,
      sortOrder: parsed.sortOrder ?? 0,
    },
  });
  res.status(201).json(banner);
});

/**
 * PUT /api/admin/heroes/:pageSlug — upsert the banner for a page slug
 * (one banner per pageSlug+sortOrder). When the image changes, the old
 * Cloudinary image is destroyed.
 */
router.put("/:pageSlug", async (req: Request, res: Response) => {
  const parsed = HeroBannerSchema.parse(req.body) as HeroInput;
  const sortOrder = parsed.sortOrder ?? 0;
  const existing = await prisma.heroBanner.findUnique({
    where: { pageSlug_sortOrder: { pageSlug: routeParam(req, "pageSlug"), sortOrder } },
  });
  if (existing?.publicId && parsed.publicId && existing.publicId !== parsed.publicId) {
    await destroyImage(existing.publicId).catch((e) => console.error("[media] destroy failed:", e));
  }
  if (existing?.publicId && parsed.imageUrl !== existing.imageUrl && !parsed.publicId) {
    await destroyImage(existing.publicId).catch((e) => console.error("[media] destroy failed:", e));
  }
  const banner = await prisma.heroBanner.upsert({
    where: { pageSlug_sortOrder: { pageSlug: routeParam(req, "pageSlug"), sortOrder } },
    update: {
      title: parsed.title,
      subtitle: parsed.subtitle ?? null,
      ctaText: parsed.ctaText ?? null,
      ctaLink: parsed.ctaLink ?? null,
      imageUrl: parsed.imageUrl,
      publicId: parsed.publicId ?? existing?.publicId ?? null,
      isActive: parsed.isActive ?? true,
    },
    create: {
      pageSlug: routeParam(req, "pageSlug"),
      title: parsed.title,
      subtitle: parsed.subtitle ?? null,
      ctaText: parsed.ctaText ?? null,
      ctaLink: parsed.ctaLink ?? null,
      imageUrl: parsed.imageUrl,
      publicId: parsed.publicId ?? null,
      isActive: parsed.isActive ?? true,
      sortOrder,
    },
  });
  res.json(banner);
});

/** DELETE /api/admin/heroes/:id — deletes the row and its Cloudinary image. */
router.delete("/:id", async (req: Request, res: Response) => {
  const banner = await prisma.heroBanner.findUnique({ where: { id: routeParam(req, "id") } });
  if (!banner) throw new ApiError(404, "Hero banner not found");
  await prisma.heroBanner.delete({ where: { id: routeParam(req, "id") } });
  if (banner.publicId) {
    await destroyImage(banner.publicId).catch((e) => console.error("[media] destroy failed:", e));
  }
  res.json({ ok: true });
});

export default router;
