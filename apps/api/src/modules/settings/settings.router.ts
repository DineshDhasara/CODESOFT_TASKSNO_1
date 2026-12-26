import { Router } from "express";
import Decimal from "decimal.js";
import { institutionSettingsSchema, createUserSchema } from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { hashPassword } from "../../lib/crypto";
import { recordAudit } from "../../lib/audit";
import { paginateParams, paginatedResponse } from "../../lib/errors";
import { requireAuth, requireRoles } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.get("/", async (_req, res, next) => {
  try {
    const settings = await prisma.institutionSettings.upsert({
      where: { id: "default" },
      update: {},
      create: { id: "default" },
    });
    res.json({ data: settings });
  } catch (err) {
    next(err);
  }
});

settingsRouter.patch("/", requireRoles("ADMIN"), validateBody(institutionSettingsSchema), async (req, res, next) => {
  try {
    const b = req.body;
    const updated = await prisma.institutionSettings.upsert({
      where: { id: "default" },
      update: {
        institutionName: b.institutionName,
        tagline: b.tagline ?? null,
        email: b.email || null,
        phone: b.phone ?? null,
        address: b.address ?? null,
        website: b.website ?? null,
        currency: b.currency,
        timezone: b.timezone,
        dateFormat: b.dateFormat,
        lowAttendanceThreshold: new Decimal(b.lowAttendanceThreshold),
        lateAttendanceWeight: new Decimal(b.lateAttendanceWeight),
        excludeExcusedAttendance: b.excludeExcusedAttendance,
        supportLowMarksThreshold: new Decimal(b.supportLowMarksThreshold),
        gpaEnabled: b.gpaEnabled,
      },
      create: {
        id: "default",
        institutionName: b.institutionName,
        currency: b.currency,
        timezone: b.timezone,
      },
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "SETTINGS_UPDATED",
      entityType: "InstitutionSettings",
      entityId: "default",
      summary: `Updated institutional settings (${b.institutionName}, ${b.currency}, ${b.timezone})`,
      ipAddress: req.ip,
    });

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

export const auditLogsRouter = Router();
auditLogsRouter.use(requireAuth, requireRoles("ADMIN"));

auditLogsRouter.get("/", async (req, res, next) => {
  try {
    const { page, pageSize, skip, take } = paginateParams(Number(req.query.page), Number(req.query.pageSize));
    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { id: true, fullName: true, email: true, role: true } } },
      }),
      prisma.auditLog.count(),
    ]);
    res.json(paginatedResponse(items, total, page, pageSize));
  } catch (err) {
    next(err);
  }
});

export const usersRouter = Router();
usersRouter.use(requireAuth, requireRoles("ADMIN"));

usersRouter.get("/", async (req, res, next) => {
  try {
    const { page, pageSize, skip, take } = paginateParams(Number(req.query.page), Number(req.query.pageSize));
    const [items, total] = await Promise.all([
      prisma.user.findMany({
        skip,
        take,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          email: true,
          username: true,
          fullName: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
        },
      }),
      prisma.user.count(),
    ]);
    res.json(paginatedResponse(items, total, page, pageSize));
  } catch (err) {
    next(err);
  }
});

usersRouter.post("/", validateBody(createUserSchema), async (req, res, next) => {
  try {
    const passwordHash = await hashPassword(req.body.password);
    const created = await prisma.user.create({
      data: {
        email: req.body.email.toLowerCase(),
        username: req.body.username.toLowerCase(),
        fullName: req.body.fullName,
        passwordHash,
        role: req.body.role,
        isActive: true,
        notificationPreference: { create: {} },
      },
      select: {
        id: true,
        email: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

