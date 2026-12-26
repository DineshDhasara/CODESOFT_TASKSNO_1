import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
} from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { env, isDemoEnabled, isProduction } from "../../config/env";
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "../../lib/crypto";
import { AppError } from "../../lib/errors";
import { recordAudit } from "../../lib/audit";
import { requireAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 15 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Too many login attempts. Please wait a few minutes and try again.",
    },
  },
});

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProduction ? 10 : 50,
  standardHeaders: true,
  legacyHeaders: false,
});

function setSessionCookie(res: import("express").Response, token: string, expiresAt: Date) {
  res.cookie(env.SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction || env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

authRouter.get("/config", (_req, res) => {
  res.json({
    data: {
      demoAccountsEnabled: isDemoEnabled,
      demoAccounts: isDemoEnabled
        ? [
            { role: "ADMIN", label: "Administrator", email: "admin@dhasara.example", hint: "Full institutional access" },
            { role: "TEACHER", label: "Teacher", email: "teacher@dhasara.example", hint: "Prof. Vikramaditya Rao (CSE)" },
            { role: "STUDENT", label: "Student", email: "student@dhasara.example", hint: "Aarav Sharma (ADM-2026-0001)" },
          ]
        : [],
    },
  });
});

authRouter.post("/login", loginLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const { identifier, password, rememberMe } = req.body;
    const normalized = identifier.toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: normalized }, { username: normalized }],
      },
      include: {
        student: { select: { id: true, admissionNumber: true, departmentId: true, classId: true, sectionId: true } },
        teacher: { select: { id: true, employeeId: true, departmentId: true } },
      },
    });

    if (!user || user.archivedAt) {
      return next(AppError.unauthorized("Invalid email/username or password", "INVALID_CREDENTIALS"));
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return next(
        AppError.forbidden(
          "Account temporarily locked due to repeated failed attempts. Try again shortly.",
          "ACCOUNT_LOCKED",
        ),
      );
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,
          lockedUntil: attempts >= 8 ? new Date(Date.now() + 10 * 60 * 1000) : null,
        },
      });
      await recordAudit({
        actorId: user.id,
        actorRole: user.role,
        action: "LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        summary: `Failed login attempt (${attempts})`,
        ipAddress: req.ip,
      });
      return next(AppError.unauthorized("Invalid email/username or password", "INVALID_CREDENTIALS"));
    }

    if (!user.isActive) {
      return next(AppError.forbidden("Account is deactivated. Please contact the administrator."));
    }

    const rawToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(rawToken);
    const csrfToken = generateOpaqueToken(24);
    const ttlMs = rememberMe
      ? env.SESSION_REMEMBER_TTL_DAYS * 24 * 60 * 60 * 1000
      : env.SESSION_TTL_HOURS * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + ttlMs);

    await prisma.$transaction([
      prisma.session.create({
        data: {
          userId: user.id,
          tokenHash,
          csrfToken,
          rememberMe: Boolean(rememberMe),
          ipAddress: req.ip ?? null,
          userAgent: req.headers["user-agent"]?.slice(0, 300) ?? null,
          expiresAt,
        },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
        },
      }),
    ]);

    setSessionCookie(res, rawToken, expiresAt);

    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "LOGIN_SUCCESS",
      entityType: "Session",
      summary: `${user.fullName} signed in`,
      ipAddress: req.ip,
    });

    res.json({
      data: {
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          fullName: user.fullName,
          role: user.role,
          avatarUrl: user.avatarUrl,
          studentId: user.student?.id ?? null,
          teacherId: user.teacher?.id ?? null,
          admissionNumber: user.student?.admissionNumber ?? null,
          employeeId: user.teacher?.employeeId ?? null,
        },
        csrfToken,
        expiresAt: expiresAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.id },
      select: {
        id: true,
        email: true,
        username: true,
        fullName: true,
        role: true,
        avatarUrl: true,
        lastLoginAt: true,
        student: {
          select: {
            id: true,
            admissionNumber: true,
            rollNumber: true,
            department: { select: { id: true, name: true, code: true } },
            class: { select: { id: true, name: true, code: true } },
            section: { select: { id: true, name: true } },
          },
        },
        teacher: {
          select: {
            id: true,
            employeeId: true,
            designation: true,
            department: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });
    if (!user) return next(AppError.unauthorized());

    res.json({
      data: {
        user: {
          ...user,
          studentId: user.student?.id ?? null,
          teacherId: user.teacher?.id ?? null,
        },
        csrfToken: req.auth!.csrfToken,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", requireAuth, async (req, res, next) => {
  try {
    await prisma.session.update({
      where: { id: req.auth!.sessionId },
      data: { revokedAt: new Date() },
    });
    res.clearCookie(env.SESSION_COOKIE_NAME, { path: "/" });
    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "LOGOUT",
      entityType: "Session",
      entityId: req.auth!.sessionId,
      summary: `${req.auth!.fullName} signed out`,
      ipAddress: req.ip,
    });
    res.json({ data: { success: true } });
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  "/forgot-password",
  resetLimiter,
  validateBody(forgotPasswordSchema),
  async (req, res, next) => {
    try {
      const email = req.body.email.toLowerCase();
      const user = await prisma.user.findUnique({ where: { email } });

      // Always return neutral response to prevent account enumeration
      let devResetToken: string | undefined;
      if (user && user.isActive && !user.archivedAt) {
        const raw = generateOpaqueToken(32);
        await prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: sha256Hex(raw),
            expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          },
        });
        await recordAudit({
          actorId: user.id,
          actorRole: user.role,
          action: "PASSWORD_RESET_REQUESTED",
          entityType: "User",
          entityId: user.id,
          summary: "Password reset token issued",
          ipAddress: req.ip,
        });
        if (!isProduction) {
          devResetToken = raw;
        }
      }

      res.json({
        data: {
          message:
            "If an active account matches that email, password reset instructions have been prepared.",
          ...(devResetToken ? { devPreviewToken: devResetToken } : {}),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  "/reset-password",
  resetLimiter,
  validateBody(resetPasswordSchema),
  async (req, res, next) => {
    try {
      const { token, newPassword } = req.body;
      const record = await prisma.passwordResetToken.findUnique({
        where: { tokenHash: sha256Hex(token) },
      });

      if (!record || record.usedAt || record.expiresAt < new Date()) {
        return next(AppError.badRequest("Password reset token is invalid or expired."));
      }

      const newHash = await hashPassword(newPassword);
      await prisma.$transaction([
        prisma.user.update({
          where: { id: record.userId },
          data: {
            passwordHash: newHash,
            failedLoginAttempts: 0,
            lockedUntil: null,
            mustChangePassword: false,
          },
        }),
        prisma.passwordResetToken.update({
          where: { id: record.id },
          data: { usedAt: new Date() },
        }),
        // Revoke all active sessions on password reset
        prisma.session.updateMany({
          where: { userId: record.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);

      res.json({ data: { message: "Password updated successfully. Please sign in again." } });
    } catch (err) {
      next(err);
    }
  },
);

authRouter.post(
  "/change-password",
  requireAuth,
  validateBody(changePasswordSchema),
  async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = await prisma.user.findUnique({ where: { id: req.auth!.id } });
      if (!user) return next(AppError.notFound());

      const valid = await verifyPassword(user.passwordHash, currentPassword);
      if (!valid) {
        return next(AppError.badRequest("Current password is incorrect."));
      }

      const newHash = await hashPassword(newPassword);
      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: newHash, mustChangePassword: false },
        }),
        prisma.session.updateMany({
          where: { userId: user.id, id: { not: req.auth!.sessionId }, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);

      await recordAudit({
        actorId: user.id,
        actorRole: user.role,
        action: "PASSWORD_CHANGED",
        entityType: "User",
        entityId: user.id,
        summary: `${user.fullName} updated their password`,
        ipAddress: req.ip,
      });

      res.json({ data: { message: "Password changed successfully." } });
    } catch (err) {
      next(err);
    }
  },
);

