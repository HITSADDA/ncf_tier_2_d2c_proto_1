import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "Validation failed",
      details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
    return;
  }
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // Prisma unique-constraint / known request errors surface as 400/409, not 500.
  const code = (err as { code?: string } | null)?.code;
  if (code === "P2002") {
    res.status(409).json({ error: "A record with that unique value already exists" });
    return;
  }
  if (typeof code === "string" && code.startsWith("P2")) {
    res.status(400).json({ error: "Database request failed" });
    return;
  }
  console.error("[api] unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
}

export default errorHandler;
