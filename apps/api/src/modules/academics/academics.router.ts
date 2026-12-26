import { Router } from "express";
import {
  departmentSchema,
  academicYearSchema,
  academicTermSchema,
  classSchema,
  sectionSchema,
  subjectSchema,
  classroomSchema,
  gradeScaleSchema,
} from "@dhasara/shared";
import Decimal from "decimal.js";
import { prisma } from "../../lib/prisma";
import { AppError, parseDateOnly } from "../../lib/errors";
import { recordAudit } from "../../lib/audit";
import { requireAuth, requireRoles } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const academicsRouter = Router();
academicsRouter.use(requireAuth);

// ---------------- Departments ----------------
academicsRouter.get("/departments", async (req, res, next) => {
  try {
    const includeArchived = req.query.includeArchived === "true" && req.auth!.role === "ADMIN";
    const items = await prisma.department.findMany({
      where: includeArchived ? {} : { archivedAt: null },
      include: {
        _count: { select: { students: true, teachers: true, classes: true, subjects: true } },
      },
      orderBy: { name: "asc" },
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

academicsRouter.post("/departments", requireRoles("ADMIN"), validateBody(departmentSchema), async (req, res, next) => {
  try {
    const item = await prisma.department.create({ data: req.body });
    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "DEPARTMENT_CREATED",
      entityType: "Department",
      entityId: item.id,
      summary: `Created department ${item.name} (${item.code})`,
      ipAddress: req.ip,
    });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

academicsRouter.patch("/departments/:id", requireRoles("ADMIN"), validateBody(departmentSchema.partial()), async (req, res, next) => {
  try {
    const item = await prisma.department.update({ where: { id: String(req.params.id) }, data: req.body });
    res.json({ data: item });
  } catch (err) {
    next(err);
  }
});

// ---------------- Academic Years ----------------
academicsRouter.get("/academic-years", async (_req, res, next) => {
  try {
    const items = await prisma.academicYear.findMany({
      where: { archivedAt: null },
      include: { terms: { orderBy: { startDate: "asc" } } },
      orderBy: { startDate: "desc" },
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

academicsRouter.post("/academic-years", requireRoles("ADMIN"), validateBody(academicYearSchema), async (req, res, next) => {
  try {
    const { name, startDate, endDate, isCurrent } = req.body;
    if (startDate >= endDate) return next(AppError.badRequest("End date must be after start date"));
    const item = await prisma.$transaction(async (tx) => {
      if (isCurrent) {
        await tx.academicYear.updateMany({ data: { isCurrent: false } });
      }
      const created = await tx.academicYear.create({
        data: { name, startDate: parseDateOnly(startDate), endDate: parseDateOnly(endDate), isCurrent },
      });
      if (isCurrent) {
        await tx.institutionSettings.update({
          where: { id: "default" },
          data: { currentAcademicYearId: created.id },
        });
      }
      return created;
    });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

// ---------------- Terms ----------------
academicsRouter.get("/terms", async (req, res, next) => {
  try {
    const academicYearId = typeof req.query.academicYearId === "string" ? req.query.academicYearId : undefined;
    const items = await prisma.academicTerm.findMany({
      where: academicYearId ? { academicYearId } : {},
      include: { academicYear: { select: { id: true, name: true } } },
      orderBy: { startDate: "desc" },
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

academicsRouter.post("/terms", requireRoles("ADMIN"), validateBody(academicTermSchema), async (req, res, next) => {
  try {
    const { academicYearId, name, startDate, endDate, isCurrent } = req.body;
    if (startDate >= endDate) return next(AppError.badRequest("End date must be after start date"));
    const item = await prisma.$transaction(async (tx) => {
      if (isCurrent) await tx.academicTerm.updateMany({ data: { isCurrent: false } });
      const created = await tx.academicTerm.create({
        data: { academicYearId, name, startDate: parseDateOnly(startDate), endDate: parseDateOnly(endDate), isCurrent },
      });
      if (isCurrent) {
        await tx.institutionSettings.update({
          where: { id: "default" },
          data: { currentAcademicTermId: created.id },
        });
      }
      return created;
    });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

// ---------------- Classes ----------------
academicsRouter.get("/classes", async (req, res, next) => {
  try {
    const departmentId = typeof req.query.departmentId === "string" ? req.query.departmentId : undefined;
    const items = await prisma.class.findMany({
      where: { archivedAt: null, ...(departmentId ? { departmentId } : {}) },
      include: {
        department: { select: { id: true, name: true, code: true } },
        sections: { where: { archivedAt: null }, orderBy: { name: "asc" } },
        _count: { select: { students: true, subjects: true } },
      },
      orderBy: [{ department: { name: "asc" } }, { level: "asc" }],
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

academicsRouter.post("/classes", requireRoles("ADMIN"), validateBody(classSchema), async (req, res, next) => {
  try {
    const item = await prisma.class.create({ data: req.body });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

// ---------------- Sections ----------------
academicsRouter.get("/sections", async (req, res, next) => {
  try {
    const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
    const items = await prisma.section.findMany({
      where: { archivedAt: null, ...(classId ? { classId } : {}) },
      include: {
        class: {
          select: {
            id: true,
            name: true,
            code: true,
            department: { select: { id: true, name: true, code: true } },
          },
        },
        _count: { select: { students: true } },
      },
      orderBy: [{ class: { code: "asc" } }, { name: "asc" }],
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

academicsRouter.post("/sections", requireRoles("ADMIN"), validateBody(sectionSchema), async (req, res, next) => {
  try {
    const item = await prisma.section.create({ data: req.body });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

// ---------------- Subjects ----------------
academicsRouter.get("/subjects", async (req, res, next) => {
  try {
    const departmentId = typeof req.query.departmentId === "string" ? req.query.departmentId : undefined;
    const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
    const items = await prisma.subject.findMany({
      where: {
        archivedAt: null,
        ...(departmentId ? { departmentId } : {}),
        ...(classId ? { classId } : {}),
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
        class: { select: { id: true, name: true, code: true } },
      },
      orderBy: { code: "asc" },
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

academicsRouter.post("/subjects", requireRoles("ADMIN"), validateBody(subjectSchema), async (req, res, next) => {
  try {
    const cls = await prisma.class.findUnique({ where: { id: req.body.classId } });
    if (!cls || cls.departmentId !== req.body.departmentId) {
      return next(AppError.badRequest("Selected class does not belong to the chosen department."));
    }
    const item = await prisma.subject.create({
      data: { ...req.body, credits: new Decimal(req.body.credits) },
    });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

// ---------------- Classrooms ----------------
academicsRouter.get("/classrooms", async (_req, res, next) => {
  try {
    const items = await prisma.classroom.findMany({ orderBy: { name: "asc" } });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

academicsRouter.post("/classrooms", requireRoles("ADMIN"), validateBody(classroomSchema), async (req, res, next) => {
  try {
    const item = await prisma.classroom.create({ data: req.body });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

// ---------------- Grade Scales ----------------
academicsRouter.get("/grade-scales", async (_req, res, next) => {
  try {
    const items = await prisma.gradeScale.findMany({
      include: { bands: { orderBy: { minPercent: "desc" } } },
      orderBy: { isDefault: "desc" },
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

academicsRouter.post("/grade-scales", requireRoles("ADMIN"), validateBody(gradeScaleSchema), async (req, res, next) => {
  try {
    const { name, isDefault, gpaEnabled, bands } = req.body;
    const item = await prisma.$transaction(async (tx) => {
      if (isDefault) await tx.gradeScale.updateMany({ data: { isDefault: false } });
      return tx.gradeScale.create({
        data: {
          name,
          isDefault,
          gpaEnabled,
          bands: {
            create: bands.map((b: { label: string; minPercent: number; maxPercent: number; gradePoint?: number | null; remark?: string | null }) => ({
              label: b.label,
              minPercent: new Decimal(b.minPercent),
              maxPercent: new Decimal(b.maxPercent),
              gradePoint: b.gradePoint !== null && b.gradePoint !== undefined ? new Decimal(b.gradePoint) : null,
              remark: b.remark ?? null,
            })),
          },
        },
        include: { bands: { orderBy: { minPercent: "desc" } } },
      });
    });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});
