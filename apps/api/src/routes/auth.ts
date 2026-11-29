import bcrypt from "bcryptjs";
import { Router, type Request, type Response } from "express";
import { LoginSchema, RegisterSchema, Role } from "@ncf/shared-types";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { signToken } from "../middleware/auth";

const router = Router();

function publicUser(user: { id: string; email: string; name: string | null; mobile: string | null; role: string }) {
  return { id: user.id, email: user.email, name: user.name, mobile: user.mobile, role: user.role };
}

/**
 * POST /api/auth/verify-credentials
 * Body: LoginSchema { email, password, requireAdminPanelAccess? }.
 * Returns { user, apiAccessToken } — JWT signed with AUTH_SECRET, 7d expiry.
 * When requireAdminPanelAccess is true, CUSTOMER accounts are rejected 403.
 */
router.post("/verify-credentials", async (req: Request, res: Response) => {
  const parsed = LoginSchema.parse(req.body) as {
    email: string;
    password: string;
    requireAdminPanelAccess?: boolean;
  };
  const user = await prisma.user.findUnique({ where: { email: parsed.email } });
  if (!user) throw new ApiError(401, "Invalid email or password");
  const ok = await bcrypt.compare(parsed.password, user.passwordHash);
  if (!ok) throw new ApiError(401, "Invalid email or password");
  if (parsed.requireAdminPanelAccess && user.role === Role.CUSTOMER) {
    throw new ApiError(403, "This account does not have admin panel access");
  }
  const apiAccessToken = signToken(user);
  res.json({ user: publicUser(user), apiAccessToken });
});

/**
 * POST /api/auth/register — creates a CUSTOMER account.
 */
router.post("/register", async (req: Request, res: Response) => {
  const parsed = RegisterSchema.parse(req.body) as {
    email: string;
    password: string;
    name?: string;
    mobile?: string;
  };
  const existing = await prisma.user.findUnique({ where: { email: parsed.email } });
  if (existing) throw new ApiError(409, "An account with that email already exists");
  const passwordHash = await bcrypt.hash(parsed.password, 10);
  const user = await prisma.user.create({
    data: {
      email: parsed.email,
      passwordHash,
      name: parsed.name ?? null,
      mobile: parsed.mobile ?? null,
      role: Role.CUSTOMER,
    },
  });
  const apiAccessToken = signToken(user);
  res.status(201).json({ user: publicUser(user), apiAccessToken });
});

export default router;
