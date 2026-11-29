import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  CLOUDINARY_CLOUD_NAME: z.string().min(1, "CLOUDINARY_CLOUD_NAME is required"),
  CLOUDINARY_API_KEY: z.string().min(1, "CLOUDINARY_API_KEY is required"),
  CLOUDINARY_API_SECRET: z.string().min(1, "CLOUDINARY_API_SECRET is required"),
  SHIPROCKET_EMAIL: z.string().email("SHIPROCKET_EMAIL must be a valid email"),
  SHIPROCKET_PASSWORD: z.string().min(1, "SHIPROCKET_PASSWORD is required"),
  SHIPROCKET_WEBHOOK_SECRET: z.string().min(1, "SHIPROCKET_WEBHOOK_SECRET is required"),
  SHIPROCKET_PICKUP_POSTCODE: z.string().regex(/^\d{6}$/, "SHIPROCKET_PICKUP_POSTCODE must be a 6-digit Indian postcode"),
  CORS_ORIGINS: z
    .string()
    .min(1, "CORS_ORIGINS is required")
    .transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean)),
});

export type Env = z.infer<typeof EnvSchema>;

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
  throw new Error(`Invalid environment variables: ${details}`);
}

export const env: Env = parsed.data;
