import type { Request, Response, NextFunction } from "express";
import type { Role } from "@prisma/client";
import { hasPermission, type Permission } from "@dhasara/shared";
import { prisma } from "../lib/prisma";
import { env, allowedOrigins } from "../config/env";
import { safeEqual, sha256Hex } from "../lib/crypto";
import { AppError } from "../lib/errors";

export interface AuthenticatedUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: Role;
  avatarUrl: string | null;
  studentId: string | null;
  teacherId: string | null;
  sessionId: string;
  csrfToken: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthenticatedUser;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[env.SESSION_COOKIE_NAME];
  if (!token || typeof token !== "string") {
    return next(AppError.unauthorized("Please sign in to continue"));
  }

  const tokenHash = sha256Hex(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          student: { select: { id: true, departmentId: true, classId: true, sectionId: true } },
          teacher: { select: { id: true, departmentId: true } },
        },
      },
    },
  });

  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    return next(AppError.unauthorized("Your session has expired. Please sign in again."));
  }

  if (!session.user.isActive || session.user.archivedAt) {
    return next(AppError.forbidden("Your account is deactivated. Contact the administrator."));
  }

  // CSRF validation for authenticated state-changing requests
  const method = req.method.toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.includes(origin)) {
      return next(AppError.forbidden("Request origin is not allowed", "CSRF_ORIGIN_DENIED"));
    }
    const headerToken = req.headers["x-csrf-token"];
    if (!headerToken || typeof headerToken !== "string" || !safeEqual(headerToken, session.csrfToken)) {
      return next(AppError.forbidden("Invalid or missing CSRF token", "CSRF_INVALID"));
    }
  }

  req.auth = {
    id: session.user.id,
    email: session.user.email,
    username: session.user.username,
    fullName: session.user.fullName,
    role: session.user.role,
    avatarUrl: session.user.avatarUrl,
    studentId: session.user.student?.id ?? null,
    teacherId: session.user.teacher?.id ?? null,
    sessionId: session.id,
    csrfToken: session.csrfToken,
  };

  // Throttled lastSeenAt update (best-effort)
  if (Date.now() - session.lastSeenAt.getTime() > 5 * 60 * 1000) {
    prisma.session
      .update({ where: { id: session.id }, data: { lastSeenAt: new Date() } })
      .catch(() => {});
  }

  next();
}

export function requireRoles(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(AppError.unauthorized());
    if (!roles.includes(req.auth.role)) {
      return next(AppError.forbidden("Access denied for your role"));
    }
    next();
  };
}

export function requirePermission(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(AppError.unauthorized());
    if (!hasPermission(req.auth.role, permission)) {
      return next(AppError.forbidden("Insufficient permissions"));
    }
    next();
  };
}

/** Returns section IDs assigned to a teacher (across current or all terms). */
export async function getTeacherAssignedSectionIds(teacherId: string): Promise<string[]> {
  const assignments = await prisma.teacherAssignment.findMany({
    where: { teacherId },
    select: { sectionId: true },
  });
  return Array.from(new Set(assignments.map((a) => a.sectionId)));
}

export async function isTeacherAssignedToSubjectSection(
  teacherId: string,
  subjectId: string,
  sectionId: string,
): Promise<boolean> {
  const found = await prisma.teacherAssignment.findFirst({
    where: { teacherId, subjectId, sectionId },
    select: { id: true },
  });
  return Boolean(found);
}

