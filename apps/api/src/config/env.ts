import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_URL: z.string().default("http://localhost:3000"),
  ALLOWED_ORIGINS: z.string().default("http://localhost:3000,http://127.0.0.1:3000"),
  LOG_LEVEL: z.string().default("info"),
  SESSION_COOKIE_NAME: z.string().default("dhasara_session"),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(24),
  SESSION_REMEMBER_TTL_DAYS: z.coerce.number().positive().default(30),
  SESSION_SECRET: z.string().min(16, "SESSION_SECRET must be at least 16 chars"),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  ENABLE_DEMO_ACCOUNTS: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  UPLOAD_DIR: z.string().default(process.env.VERCEL ? "/tmp/dhasara-uploads" : "./uploads"),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().max(25).default(5),
  DEFAULT_TIMEZONE: z.string().default("Asia/Kolkata"),
  DEFAULT_CURRENCY: z.string().default("INR"),
});

export const env = envSchema.parse(process.env);

const vercelOrigins = [
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
  process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "",
].filter(Boolean);

export const allowedOrigins = Array.from(
  new Set([
    ...env.ALLOWED_ORIGINS.split(",")
      .map((o) => o.trim())
      .filter(Boolean),
    ...vercelOrigins,
  ]),
);

export const isProduction = env.NODE_ENV === "production";
export const isDemoEnabled = !isProduction && env.ENABLE_DEMO_ACCOUNTS;

