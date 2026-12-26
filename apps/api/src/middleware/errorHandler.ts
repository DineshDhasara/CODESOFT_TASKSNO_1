import type { Request, Response, NextFunction } from "express";
import { Prisma } from "@prisma/client";
import { MulterError } from "multer";
import { AppError } from "../lib/errors";
import { logger } from "../lib/logger";
import { isProduction } from "../config/env";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "The requested API endpoint does not exist.",
    },
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (err instanceof MulterError) {
    return res.status(400).json({
      error: {
        code: "UPLOAD_ERROR",
        message: err.code === "LIMIT_FILE_SIZE" ? "File exceeds maximum allowed size." : err.message,
      },
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(", ") : "field";
      return res.status(409).json({
        error: {
          code: "DUPLICATE_RECORD",
          message: `A record with this ${target} already exists.`,
        },
      });
    }
    if (err.code === "P2025") {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "The requested record was not found.",
        },
      });
    }
    if (err.code === "P2003") {
      return res.status(409).json({
        error: {
          code: "REFERENCE_CONFLICT",
          message: "Operation conflicts with related records.",
        },
      });
    }
  }

  logger.error({ err, method: req.method, path: req.originalUrl }, "Unhandled server error");

  return res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: isProduction
        ? "An unexpected server error occurred. Please try again."
        : err instanceof Error
          ? err.message
          : "Internal server error",
    },
  });
}

