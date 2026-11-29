import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { signUpload } from "../services/media.service";
import { ApiError } from "../middleware/errorHandler";

const router = Router();

const SignBodySchema = z.object({ folder: z.string().min(1).max(120).optional() });

/**
 * POST /api/media/sign — SUPER_ADMIN or STAFF only (enforced in src/index.ts
 * via requireStaffOrAbove). Returns signature/timestamp/cloudName/apiKey
 * for a direct browser-to-Cloudinary upload.
 */
router.post("/sign", (req: Request, res: Response) => {
  const parsed = SignBodySchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new ApiError(400, "Invalid request body");
  res.json(signUpload(parsed.data.folder));
});

export default router;
