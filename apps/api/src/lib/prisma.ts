import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __ncfPrisma: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  globalThis.__ncfPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__ncfPrisma = prisma;
}

export default prisma;
