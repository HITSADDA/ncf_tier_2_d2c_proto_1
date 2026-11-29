import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@ncf/shared-types";
import { env } from "../env";
import { ApiError } from "./errorHandler";

export interface AuthUser {
  id: string;
  email: string;
  role: string;
  name: string | null;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  name: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: { id: string; email: string; role: string; name: string | null }): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, name: user.name } satisfies JwtPayload,
    env.AUTH_SECRET,
    { expiresIn: "7d" },
  );
}

export function authMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    next(new ApiError(401, "Missing or malformed Authorization header"));
    return;
  }
  const token = header.slice("Bearer ".length).trim();
  try {
    const decoded = jwt.verify(token, env.AUTH_SECRET) as JwtPayload;
    req.user = { id: decoded.sub, email: decoded.email, role: decoded.role, name: decoded.name ?? null };
    next();
  } catch {
    next(new ApiError(401, "Invalid or expired token"));
  }
}

/**
 * requireRole(...roles) — call after authMiddleware.
 * STAFF is deliberately restricted by the route tables in src/index.ts:
 * STAFF routes are only /api/admin/orders/*, /api/admin/products/*,
 * /api/admin/categories/* and /api/media/sign. Heroes and payments
 * routes require SUPER_ADMIN explicitly, so a STAFF token can never
 * reach them even if it is presented.
 */
export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new ApiError(401, "Authentication required"));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ApiError(403, "Insufficient permissions"));
      return;
    }
    next();
  };
}

export const requireSuperAdmin = requireRole(Role.SUPER_ADMIN);
export const requireStaffOrAbove = requireRole(Role.STAFF, Role.SUPER_ADMIN);
export const requireCustomer = requireRole(Role.CUSTOMER);
