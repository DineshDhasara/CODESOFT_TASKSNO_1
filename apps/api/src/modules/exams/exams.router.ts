import { Router } from "express";
import Decimal from "decimal.js";
import { createExamSchema, examSubjectSchema, timeRangesOverlap } from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { AppError, formatDateISO, parseDateOnly } from "../../lib/errors";
import { recordAudit } from "../../lib/audit";
import { createNotificationsForUsers } from "../../lib/notify";
import { requireAuth, requireRoles, getTeacherAssignedSectionIds } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const examsRouter = Router();
examsRouter.use(requireAuth);

examsRouter.get("/", async (req, res, next) => {
  try {
    const status = typeof req.query.status === "string" && req.query.status !== "ALL" ? req.query.status : undefined;
    const termId = typeof req.query.academicTermId === "string" ? req.query.academicTermId : undefined;

    const where: import("@prisma/client").Prisma.ExamWhereInput = {};
    if (status) where.status = status as import("@prisma/client").ExamStatus;
    if (termId) where.academicTermId = termId;
    if (req.auth!.role === "STUDENT") {
      where.status = { in: ["SCHEDULED", "COMPLETED", "PUBLISHED"] };
    }

    let filterSectionIds: string[] | undefined;
    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      filterSectionIds = await getTeacherAssignedSectionIds(req.auth!.teacherId);
    } else if (req.auth!.role === "STUDENT" && req.auth!.studentId) {
      const st = await prisma.student.findUnique({ where: { id: req.auth!.studentId }, select: { sectionId: true } });
      filterSectionIds = st ? [st.sectionId] : [];
    }

    const exams = await prisma.exam.findMany({
      where,
      orderBy: { startDate: "desc" },
      include: {
        academicTerm: { select: { id: true, name: true } },
        gradeScale: { select: { id: true, name: true, gpaEnabled: true } },
        subjects: {
          where: filterSectionIds ? { sectionId: { in: filterSectionIds } } : undefined,
          orderBy: [{ examDate: "asc" }, { startTime: "asc" }],
          include: {
            subject: { select: { id: true, code: true, name: true } },
            section: { include: { class: { select: { id: true, code: true, name: true } } } },
            invigilator: { select: { id: true, fullName: true } },
            _count: { select: { results: true } },
          },
        },
      },
    });

    res.json({ data: exams });
  } catch (err) {
    next(err);
  }
});

examsRouter.post("/", requireRoles("ADMIN"), validateBody(createExamSchema), async (req, res, next) => {
  try {
    const body = req.body;
    if (body.startDate > body.endDate) {
      return next(AppError.badRequest("End date must be on or after start date."));
    }
    let gradeScaleId = body.gradeScaleId;
    if (!gradeScaleId) {
      const def = await prisma.gradeScale.findFirst({ where: { isDefault: true } });
      gradeScaleId = def?.id ?? null;
    }

    const exam = await prisma.exam.create({
      data: {
        name: body.name,
        type: body.type,
        academicTermId: body.academicTermId,
        gradeScaleId,
        startDate: parseDateOnly(body.startDate),
        endDate: parseDateOnly(body.endDate),
        description: body.description ?? null,
        status: body.status,
      },
      include: { academicTerm: true, gradeScale: true },
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "EXAM_CREATED",
      entityType: "Exam",
      entityId: exam.id,
      summary: `Created exam ${exam.name}`,
      ipAddress: req.ip,
    });

    res.status(201).json({ data: exam });
  } catch (err) {
    next(err);
  }
});

examsRouter.patch("/:id/status", requireRoles("ADMIN"), async (req, res, next) => {
  try {
    const nextStatus = String(req.body.status || "");
    if (!["DRAFT", "SCHEDULED", "COMPLETED", "PUBLISHED"].includes(nextStatus)) {
      return next(AppError.badRequest("Invalid exam status."));
    }
    const examId = String(req.params.id);
    const existing = await prisma.exam.findUnique({
      where: { id: examId },
      include: { subjects: { select: { sectionId: true } } },
    });
    if (!existing) return next(AppError.notFound("Exam not found"));

    const updated = await prisma.$transaction(async (tx) => {
      const exam = await tx.exam.update({
        where: { id: examId },
        data: {
          status: nextStatus as import("@prisma/client").ExamStatus,
          ...(nextStatus === "PUBLISHED" ? { publishedAt: new Date() } : {}),
        },
      });
      if (nextStatus === "PUBLISHED") {
        await tx.examResult.updateMany({
          where: { examSubject: { examId } },
          data: { status: "PUBLISHED", publishedAt: new Date() },
        });
      }
      return exam;
    });

    // Notify affected students
    const secIds = Array.from(new Set(existing.subjects.map((s) => s.sectionId)));
    if (secIds.length > 0 && (nextStatus === "SCHEDULED" || nextStatus === "PUBLISHED")) {
      const students = await prisma.student.findMany({
        where: { sectionId: { in: secIds }, archivedAt: null },
        select: { userId: true },
      });
      createNotificationsForUsers({
        userIds: students.map((s) => s.userId),
        type: nextStatus === "PUBLISHED" ? "RESULT_PUBLISHED" : "EXAM_SCHEDULE",
        title: nextStatus === "PUBLISHED" ? `Results published: ${updated.name}` : `Exam scheduled: ${updated.name}`,
        message:
          nextStatus === "PUBLISHED"
            ? `Official results for ${updated.name} are now available on your student portal.`
            : `The schedule for ${updated.name} is now live. Check your exam timetable.`,
        linkUrl: nextStatus === "PUBLISHED" ? "/student/results" : "/student/exams",
      }).catch(() => {});
    }

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: `EXAM_STATUS_${nextStatus}`,
      entityType: "Exam",
      entityId: updated.id,
      summary: `Updated ${updated.name} status to ${nextStatus}`,
      ipAddress: req.ip,
    });

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

examsRouter.post("/subjects", requireRoles("ADMIN"), validateBody(examSubjectSchema), async (req, res, next) => {
  try {
    const body = req.body;
    if (body.passingMarks > body.maxMarks) {
      return next(AppError.badRequest("Passing marks cannot exceed maximum marks."));
    }
    if (body.startTime >= body.endTime) {
      return next(AppError.badRequest("End time must be after start time."));
    }

    const dt = parseDateOnly(body.examDate);
    // Conflict detection: section cannot have overlapping exams on same date
    const sameDayExams = await prisma.examSubject.findMany({
      where: { examDate: dt, sectionId: body.sectionId },
      include: { subject: { select: { name: true } } },
    });
    for (const ex of sameDayExams) {
      if (timeRangesOverlap(body.startTime, body.endTime, ex.startTime, ex.endTime)) {
        return next(
          AppError.conflict(
            `Schedule conflict: section already has ${ex.subject.name} scheduled (${ex.startTime}-${ex.endTime}) on ${formatDateISO(dt)}.`,
          ),
        );
      }
    }

    const created = await prisma.examSubject.create({
      data: {
        examId: body.examId,
        subjectId: body.subjectId,
        sectionId: body.sectionId,
        examDate: dt,
        startTime: body.startTime,
        endTime: body.endTime,
        maxMarks: new Decimal(body.maxMarks),
        passingMarks: new Decimal(body.passingMarks),
        invigilatorTeacherId: body.invigilatorTeacherId || null,
      },
      include: { subject: true, section: { include: { class: true } }, invigilator: true },
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});
