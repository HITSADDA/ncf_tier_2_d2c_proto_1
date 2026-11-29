import type { Request } from "express";

/**
 * Read a single route param as a string.
 * Express 5 types params as string | string[]; routes here only ever
 * define one segment per param, so the first value is the right one.
 */
export function routeParam(req: Request, name: string): string {
  const value = req.params[name];
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default routeParam;
