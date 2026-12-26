import { Router } from "express";
import { timetableEntrySchema, detectTimetableConflicts } from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import { recordAudit } from "../../lib/audit";
import { requireAuth, requireRoles } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const timetableRouter = Router();
timetableRouter.use(requireAuth);

timetableRouter.get("/", async (req, res, next) => {
  try {
    const sectionId = typeof req.query.sectionId === "string" ? req.query.sectionId : undefined;
    const teacherId = typeof req.query.teacherId === "string" ? req.query.teacherId : undefined;
    const academicTermId = typeof req.query.academicTermId === "string" ? req.query.academicTermId : undefined;

    const where: import("@prisma/client").Prisma.TimetableEntryWhereInput = {};
    if (academicTermId) where.academicTermId = academicTermId;
    if (sectionId) where.sectionId = sectionId;
    if (teacherId) where.teacherId = teacherId;

    if (req.auth!.role === "STUDENT" && req.auth!.studentId) {
      const st = await prisma.student.findUnique({ where: { id: req.auth!.studentId }, select: { sectionId: true } });
      where.sectionId = st?.sectionId ?? "__none__";
    } else if (req.auth!.role === "TEACHER" && req.auth!.teacherId && !sectionId) {
      where.teacherId = req.auth!.teacherId;
    }

    const entries = await prisma.timetableEntry.findMany({
      where,
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      include: {
        section: { include: { class: { select: { id: true, code: true, name: true } } } },
        subject: { select: { id: true, code: true, name: true } },
        teacher: { select: { id: true, fullName: true, employeeId: true } },
        classroom: { select: { id: true, name: true, building: true } },
        academicTerm: { select: { id: true, name: true } },
      },
    });

    res.json({ data: entries });
  } catch (err) {
    next(err);
  }
});

timetableRouter.post("/", requireRoles("ADMIN"), validateBody(timetableEntrySchema), async (req, res, next) => {
  try {
    const body = req.body;
    const existing = await prisma.timetableEntry.findMany({
      where: { academicTermId: body.academicTermId, dayOfWeek: body.dayOfWeek },
      include: {
        subject: { select: { name: true } },
        teacher: { select: { fullName: true } },
        classroom: { select: { name: true } },
      },
    });

    const conflicts = detectTimetableConflicts(
      body,
      existing.map((e) => ({
        id: e.id,
        dayOfWeek: e.dayOfWeek,
        startTime: e.startTime,
        endTime: e.endTime,
        teacherId: e.teacherId,
        classroomId: e.classroomId,
        sectionId: e.sectionId,
        subjectName: e.subject.name,
        teacherName: e.teacher.fullName,
        classroomName: e.classroom.name,
      })),
    );

    if (conflicts.length > 0) {
      return next(
        AppError.conflict(conflicts[0].message, { conflicts }, "TIMETABLE_CONFLICT"),
      );
    }

    const created = await prisma.timetableEntry.create({
      data: body,
      include: {
        section: { include: { class: true } },
        subject: true,
        teacher: true,
        classroom: true,
      },
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "TIMETABLE_ENTRY_CREATED",
      entityType: "TimetableEntry",
      entityId: created.id,
      summary: `Scheduled ${created.subject.code} for ${created.section.class.code}-${created.section.name} (Day ${created.dayOfWeek} ${created.startTime}-${created.endTime})`,
      ipAddress: req.ip,
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

timetableRouter.delete("/:id", requireRoles("ADMIN"), async (req, res, next) => {
  try {
    await prisma.timetableEntry.delete({ where: { id: String(req.params.id) } });
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});
