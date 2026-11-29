import { Router, type Request, type Response } from "express";
import { PostcodeCheckResponseSchema } from "@ncf/shared-types";
import { env } from "../env";
import { checkServiceability, shiprocketErrorMessage } from "../services/shiprocket.service";
import { ApiError } from "../middleware/errorHandler";
import { routeParam } from "../utils/params";

const router = Router();

/**
 * GET /api/shipping/check/:postcode?weightGrams=500 — public.
 * Validates the response against PostcodeCheckResponseSchema.
 */
router.get("/check/:postcode", async (req: Request, res: Response) => {
  const postcode = routeParam(req, "postcode");
  if (!/^\d{6}$/.test(postcode)) throw new ApiError(400, "Postcode must be a 6-digit Indian postcode");
  const weightGrams = Number(req.query.weightGrams ?? 500);
  if (!Number.isFinite(weightGrams) || weightGrams <= 0) {
    throw new ApiError(400, "weightGrams must be a positive number");
  }
  let result;
  try {
    result = await checkServiceability(postcode, weightGrams);
  } catch (err) {
    throw new ApiError(502, `Shipping check failed: ${shiprocketErrorMessage(err)}`);
  }
  const payload = PostcodeCheckResponseSchema.parse({
    serviceable: result.serviceable,
    estimatedDays: result.estimatedDays,
    extraCost: result.extraCost,
    courierName: result.courierName,
    pickupPostcode: env.SHIPROCKET_PICKUP_POSTCODE,
    postcode,
    weightGrams,
  });
  res.json(payload);
});

export default router;
