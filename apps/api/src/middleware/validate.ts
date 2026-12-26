import type { Request, Response, NextFunction } from "express";
import { ZodError, type ZodTypeAny } from "zod";
import { AppError } from "../lib/errors";

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(formatZodError(parsed.error));
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      return next(formatZodError(parsed.error));
    }
    // Store validated query on req safely (Express 5 req.query is a getter)
    (req as Request & { validatedQuery?: unknown }).validatedQuery = parsed.data;
    next();
  };
}

function formatZodError(error: ZodError): AppError {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "root";
    fieldErrors[key] = fieldErrors[key] ?? [];
    fieldErrors[key].push(issue.message);
  }
  const firstMsg = error.issues[0]?.message ?? "Validation failed";
  return AppError.badRequest(firstMsg, { fieldErrors }, "VALIDATION_ERROR");
}

