import { Router } from "express";
import { Role, EmploymentStatus, Prisma } from "@prisma/client";
import {
  createTeacherSchema,
  updateTeacherSchema,
  teacherAssignmentSchema,
} from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { hashPassword, generateOpaqueToken } from "../../lib/crypto";
import { AppError, paginateParams, paginatedResponse, parseDateOnly } from "../../lib/errors";
import { recordAudit } from "../../lib/audit";
import { requireAuth, requireRoles } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const teachersRouter = Router();
teachersRouter.use(requireAuth);

teachersRouter.get("/", async (req, res, next) => {
  try {
    if (req.auth!.role === "STUDENT") {
      return next(AppError.forbidden("Access denied."));
    }
    const { page, pageSize, skip, take } = paginateParams(
      Number(req.query.page),
      Number(req.query.pageSize),
    );
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const departmentId = typeof req.query.departmentId === "string" ? req.query.departmentId : undefined;
    const status = typeof req.query.status === "string" && req.query.status !== "ALL"
      ? (req.query.status as EmploymentStatus)
      : undefined;

    const where: Prisma.TeacherWhereInput = { archivedAt: null };
    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      where.id = req.auth!.teacherId;
    }
    if (departmentId) where.departmentId = departmentId;
    if (status) where.employmentStatus = status;
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: "insensitive" } },
        { employeeId: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { designation: { contains: search, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.teacher.findMany({
        where,
        skip,
        take,
        orderBy: { fullName: "asc" },
        include: {
          department: { select: { id: true, name: true, code: true } },
          assignments: {
            include: {
              subject: { select: { id: true, code: true, name: true } },
              section: {
                select: {
                  id: true,
                  name: true,
                  class: { select: { id: true, code: true, name: true } },
                },
              },
            },
          },
          _count: { select: { assignments: true, timetableEntries: true } },
        },
      }),
      prisma.teacher.count({ where }),
    ]);

    res.json(paginatedResponse(items, total, page, pageSize));
  } catch (err) {
    next(err);
  }
});

teachersRouter.get("/:id", async (req, res, next) => {
  try {
    const id = req.params.id === "me" ? req.auth!.teacherId ?? "" : req.params.id;
    if (req.auth!.role === "STUDENT") return next(AppError.forbidden());
    if (req.auth!.role === "TEACHER" && req.auth!.teacherId !== id) {
      return next(AppError.forbidden("Teachers can only view their own profile."));
    }

    const teacher = await prisma.teacher.findUnique({
      where: { id },
      include: {
        department: true,
        assignments: {
          include: {
            subject: true,
            academicTerm: true,
            section: {
              include: {
                class: true,
                _count: { select: { students: true } },
              },
            },
          },
        },
        timetableEntries: {
          include: {
            subject: { select: { id: true, code: true, name: true } },
            section: { include: { class: { select: { id: true, code: true, name: true } } } },
            classroom: { select: { id: true, name: true, building: true } },
          },
          orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        },
      },
    });
    if (!teacher) return next(AppError.notFound("Teacher not found"));

    const uniqueStudents = new Set<string>();
    const secIds = teacher.assignments.map((a) => a.sectionId);
    if (secIds.length > 0) {
      const sts = await prisma.student.findMany({
        where: { sectionId: { in: secIds }, archivedAt: null },
        select: { id: true },
      });
      sts.forEach((s) => uniqueStudents.add(s.id));
    }

    res.json({
      data: {
        ...teacher,
        workload: {
          assignedClasses: new Set(teacher.assignments.map((a) => a.sectionId)).size,
          assignedSubjects: new Set(teacher.assignments.map((a) => a.subjectId)).size,
          weeklyPeriods: teacher.timetableEntries.length,
          totalStudents: uniqueStudents.size,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

teachersRouter.post("/", requireRoles("ADMIN"), validateBody(createTeacherSchema), async (req, res, next) => {
  try {
    const body = req.body;
    const passwordHash = await hashPassword(body.password || `Edu@${generateOpaqueToken(8)}`);
    const username = (body.username || body.employeeId.toLowerCase().replace(/[^a-z0-9]/g, "")).toLowerCase();

    const teacher = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: body.email.toLowerCase(),
          username,
          fullName: body.fullName,
          passwordHash,
          role: Role.TEACHER,
          isActive: body.employmentStatus === "ACTIVE",
          mustChangePassword: !body.password,
          notificationPreference: { create: {} },
        },
      });
      return tx.teacher.create({
        data: {
          userId: user.id,
          employeeId: body.employeeId,
          fullName: body.fullName,
          email: body.email.toLowerCase(),
          phone: body.phone ?? null,
          departmentId: body.departmentId,
          designation: body.designation,
          qualification: body.qualification,
          joiningDate: parseDateOnly(body.joiningDate),
          employmentStatus: body.employmentStatus,
          bio: body.bio ?? null,
        },
        include: { department: true },
      });
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "TEACHER_CREATED",
      entityType: "Teacher",
      entityId: teacher.id,
      summary: `Created teacher ${teacher.fullName} (${teacher.employeeId})`,
      ipAddress: req.ip,
    });

    res.status(201).json({ data: teacher });
  } catch (err) {
    next(err);
  }
});

teachersRouter.patch("/:id", requireRoles("ADMIN"), validateBody(updateTeacherSchema), async (req, res, next) => {
  try {
    const existing = await prisma.teacher.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return next(AppError.notFound("Teacher not found"));

    const updated = await prisma.$transaction(async (tx) => {
      if (req.body.fullName || req.body.email || req.body.employmentStatus) {
        await tx.user.update({
          where: { id: existing.userId },
          data: {
            ...(req.body.fullName ? { fullName: req.body.fullName } : {}),
            ...(req.body.email ? { email: req.body.email.toLowerCase() } : {}),
            ...(req.body.employmentStatus ? { isActive: req.body.employmentStatus === "ACTIVE" } : {}),
          },
        });
      }
      return tx.teacher.update({
        where: { id: String(req.params.id) },
        data: {
          ...(req.body.fullName ? { fullName: req.body.fullName } : {}),
          ...(req.body.email ? { email: req.body.email.toLowerCase() } : {}),
          ...(req.body.phone !== undefined ? { phone: req.body.phone } : {}),
          ...(req.body.departmentId ? { departmentId: req.body.departmentId } : {}),
          ...(req.body.designation ? { designation: req.body.designation } : {}),
          ...(req.body.qualification ? { qualification: req.body.qualification } : {}),
          ...(req.body.joiningDate ? { joiningDate: parseDateOnly(req.body.joiningDate) } : {}),
          ...(req.body.employmentStatus ? { employmentStatus: req.body.employmentStatus } : {}),
          ...(req.body.bio !== undefined ? { bio: req.body.bio } : {}),
        },
        include: { department: true },
      });
    });

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

teachersRouter.post("/assignments", requireRoles("ADMIN"), validateBody(teacherAssignmentSchema), async (req, res, next) => {
  try {
    const { teacherId, subjectId, sectionId, academicTermId, isClassTeacher } = req.body;
    const [subject, section] = await Promise.all([
      prisma.subject.findUnique({ where: { id: subjectId } }),
      prisma.section.findUnique({ where: { id: sectionId } }),
    ]);
    if (!subject || !section || subject.classId !== section.classId) {
      return next(AppError.badRequest("Subject and section must belong to the same class."));
    }

    const assignment = await prisma.teacherAssignment.create({
      data: { teacherId, subjectId, sectionId, academicTermId, isClassTeacher },
      include: {
        teacher: { select: { id: true, fullName: true, employeeId: true } },
        subject: { select: { id: true, code: true, name: true } },
        section: { include: { class: { select: { id: true, code: true, name: true } } } },
        academicTerm: { select: { id: true, name: true } },
      },
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "TEACHER_ASSIGNED",
      entityType: "TeacherAssignment",
      entityId: assignment.id,
      summary: `Assigned ${assignment.teacher.fullName} to ${assignment.subject.code} (${assignment.section.class.code}-${assignment.section.name})`,
      ipAddress: req.ip,
    });

    res.status(201).json({ data: assignment });
  } catch (err) {
    next(err);
  }
});

teachersRouter.delete("/assignments/:assignmentId", requireRoles("ADMIN"), async (req, res, next) => {
  try {
    await prisma.teacherAssignment.delete({ where: { id: String(req.params.assignmentId) } });
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Teacher's own assignments shortcut
teachersRouter.get("/me/assignments", requireRoles("TEACHER"), async (req, res, next) => {
  try {
    if (!req.auth!.teacherId) return next(AppError.notFound("Teacher profile not found"));
    const items = await prisma.teacherAssignment.findMany({
      where: { teacherId: req.auth!.teacherId },
      include: {
        subject: { select: { id: true, code: true, name: true, credits: true } },
        academicTerm: { select: { id: true, name: true, isCurrent: true } },
        section: {
          include: {
            class: { include: { department: { select: { id: true, code: true, name: true } } } },
            _count: { select: { students: true } },
          },
        },
      },
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});
