import { Router } from "express";
import Decimal from "decimal.js";
import { saveMarksSchema, computeExamResult } from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import { recordAudit } from "../../lib/audit";
import { streamReportCardPdf } from "../../lib/pdf";
import {
  requireAuth,
  requireRoles,
  isTeacherAssignedToSubjectSection,
} from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const resultsRouter = Router();
resultsRouter.use(requireAuth);

// Get marks entry sheet for an examSubject (Admin & authorized Teacher)
resultsRouter.get("/sheet/:examSubjectId", requireRoles("ADMIN", "TEACHER"), async (req, res, next) => {
  try {
    const examSubjectId = String(req.params.examSubjectId);
    const examSubject = await prisma.examSubject.findUnique({
      where: { id: examSubjectId },
      include: {
        exam: { include: { gradeScale: { include: { bands: true } } } },
        subject: true,
        section: { include: { class: true } },
        results: true,
      },
    });
    if (!examSubject) return next(AppError.notFound("Examination subject not found."));

    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      const ok = await isTeacherAssignedToSubjectSection(
        req.auth!.teacherId,
        examSubject.subjectId,
        examSubject.sectionId,
      );
      if (!ok) {
        return next(AppError.forbidden("You are not authorized to enter marks for this subject/section."));
      }
    }

    const students = await prisma.student.findMany({
      where: { sectionId: examSubject.sectionId, archivedAt: null, status: "ACTIVE" },
      orderBy: [{ rollNumber: "asc" }, { fullName: "asc" }],
      select: { id: true, admissionNumber: true, rollNumber: true, fullName: true },
    });

    const resultMap = new Map(examSubject.results.map((r) => [r.studentId, r]));

    res.json({
      data: {
        examSubject: {
          id: examSubject.id,
          examId: examSubject.examId,
          examName: examSubject.exam.name,
          examStatus: examSubject.exam.status,
          subjectCode: examSubject.subject.code,
          subjectName: examSubject.subject.name,
          sectionLabel: `${examSubject.section.class.code}-${examSubject.section.name}`,
          maxMarks: Number(examSubject.maxMarks),
          passingMarks: Number(examSubject.passingMarks),
        },
        rows: students.map((st) => {
          const r = resultMap.get(st.id);
          return {
            studentId: st.id,
            admissionNumber: st.admissionNumber,
            rollNumber: st.rollNumber,
            fullName: st.fullName,
            marksObtained: r?.marksObtained !== null && r?.marksObtained !== undefined ? Number(r.marksObtained) : null,
            isAbsent: r?.isAbsent ?? false,
            percentage: r?.percentage !== null && r?.percentage !== undefined ? Number(r.percentage) : null,
            grade: r?.grade ?? null,
            gradePoint: r?.gradePoint !== null && r?.gradePoint !== undefined ? Number(r.gradePoint) : null,
            passed: r?.passed ?? false,
            status: r?.status ?? "DRAFT",
            remarks: r?.remarks ?? "",
          };
        }),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Save marks in bulk (always saved as DRAFT unless admin publishes exam)
resultsRouter.post("/marks", requireRoles("ADMIN", "TEACHER"), validateBody(saveMarksSchema), async (req, res, next) => {
  try {
    const { examSubjectId, entries } = req.body;
    const examSubject = await prisma.examSubject.findUnique({
      where: { id: examSubjectId },
      include: {
        exam: { include: { gradeScale: { include: { bands: true } } } },
        subject: true,
      },
    });
    if (!examSubject) return next(AppError.notFound("Examination subject not found."));

    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      const ok = await isTeacherAssignedToSubjectSection(
        req.auth!.teacherId,
        examSubject.subjectId,
        examSubject.sectionId,
      );
      if (!ok) {
        return next(AppError.forbidden("You are not authorized to enter marks for this subject/section."));
      }
    }

    const maxMarks = Number(examSubject.maxMarks);
    const passingMarks = Number(examSubject.passingMarks);
    const settings = await prisma.institutionSettings.findUnique({ where: { id: "default" } });
    const gpaEnabled = Boolean(settings?.gpaEnabled && examSubject.exam.gradeScale?.gpaEnabled);
    const bands = (examSubject.exam.gradeScale?.bands ?? []).map((b) => ({
      label: b.label,
      minPercent: Number(b.minPercent),
      maxPercent: Number(b.maxPercent),
      gradePoint: b.gradePoint !== null ? Number(b.gradePoint) : null,
    }));

    for (const e of entries) {
      if (!e.isAbsent && e.marksObtained !== null) {
        if (e.marksObtained < 0 || e.marksObtained > maxMarks) {
          return next(
            AppError.badRequest(
              `Marks must be between 0 and ${maxMarks} (received ${e.marksObtained}).`,
            ),
          );
        }
      }
    }

    const savedCount = await prisma.$transaction(async (tx) => {
      let count = 0;
      for (const e of entries) {
        if (!e.isAbsent && e.marksObtained === null) continue;
        const computed = computeExamResult({
          marksObtained: e.isAbsent ? null : e.marksObtained,
          maxMarks,
          passingMarks,
          isAbsent: e.isAbsent,
          gradeBands: bands,
          gpaEnabled,
        });

        await tx.examResult.upsert({
          where: { examSubjectId_studentId: { examSubjectId, studentId: e.studentId } },
          update: {
            marksObtained: e.isAbsent || e.marksObtained === null ? null : new Decimal(e.marksObtained),
            isAbsent: e.isAbsent,
            percentage: computed.percentage !== null ? new Decimal(computed.percentage) : null,
            grade: computed.grade,
            gradePoint: computed.gradePoint !== null ? new Decimal(computed.gradePoint) : null,
            passed: computed.passed,
            remarks: e.remarks ?? null,
            enteredById: req.auth!.id,
            // Preserve PUBLISHED only if already published by admin; otherwise save as DRAFT
            ...(examSubject.exam.status === "PUBLISHED" ? {} : { status: "DRAFT" }),
          },
          create: {
            examSubjectId,
            studentId: e.studentId,
            marksObtained: e.isAbsent || e.marksObtained === null ? null : new Decimal(e.marksObtained),
            isAbsent: e.isAbsent,
            percentage: computed.percentage !== null ? new Decimal(computed.percentage) : null,
            grade: computed.grade,
            gradePoint: computed.gradePoint !== null ? new Decimal(computed.gradePoint) : null,
            passed: computed.passed,
            status: examSubject.exam.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
            remarks: e.remarks ?? null,
            enteredById: req.auth!.id,
          },
        });
        count += 1;
      }
      return count;
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "MARKS_SAVED",
      entityType: "ExamSubject",
      entityId: examSubjectId,
      summary: `Saved marks for ${savedCount} students in ${examSubject.subject.code} (${examSubject.exam.name})`,
      ipAddress: req.ip,
    });

    res.json({ data: { savedCount } });
  } catch (err) {
    next(err);
  }
});

// Student published results (strictly enforces PUBLISHED only for STUDENT role)
resultsRouter.get("/student/:studentId", async (req, res, next) => {
  try {
    const studentId = req.params.studentId === "me" ? req.auth!.studentId ?? "" : req.params.studentId;
    if (req.auth!.role === "STUDENT" && req.auth!.studentId !== studentId) {
      return next(AppError.forbidden("Students can only view their own published results."));
    }

    const [results, settings] = await Promise.all([
      prisma.examResult.findMany({
        where: {
          studentId,
          ...(req.auth!.role === "STUDENT" ? { status: "PUBLISHED" } : {}),
        },
        include: {
          examSubject: {
            include: {
              exam: { include: { academicTerm: true, gradeScale: true } },
              subject: true,
            },
          },
        },
        orderBy: [{ examSubject: { exam: { startDate: "desc" } } }, { examSubject: { subject: { code: "asc" } } }],
      }),
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
    ]);

    // Group by exam
    const examMap = new Map<string, {
      examId: string;
      examName: string;
      examType: string;
      termName: string;
      gpaEnabled: boolean;
      rows: Array<{
        id: string;
        subjectCode: string;
        subjectName: string;
        maxMarks: number;
        passingMarks: number;
        marksObtained: number | null;
        isAbsent: boolean;
        percentage: number | null;
        grade: string | null;
        gradePoint: number | null;
        passed: boolean;
        status: string;
      }>;
    }>();

    for (const r of results) {
      const ex = r.examSubject.exam;
      if (!examMap.has(ex.id)) {
        examMap.set(ex.id, {
          examId: ex.id,
          examName: ex.name,
          examType: ex.type,
          termName: ex.academicTerm.name,
          gpaEnabled: Boolean(settings?.gpaEnabled && ex.gradeScale?.gpaEnabled),
          rows: [],
        });
      }
      examMap.get(ex.id)!.rows.push({
        id: r.id,
        subjectCode: r.examSubject.subject.code,
        subjectName: r.examSubject.subject.name,
        maxMarks: Number(r.examSubject.maxMarks),
        passingMarks: Number(r.examSubject.passingMarks),
        marksObtained: r.marksObtained !== null ? Number(r.marksObtained) : null,
        isAbsent: r.isAbsent,
        percentage: r.percentage !== null ? Number(r.percentage) : null,
        grade: r.grade,
        gradePoint: r.gradePoint !== null ? Number(r.gradePoint) : null,
        passed: r.passed,
        status: r.status,
      });
    }

    const grouped = Array.from(examMap.values()).map((g) => {
      const scored = g.rows.filter((r) => !r.isAbsent && r.marksObtained !== null);
      const totalObtained = scored.reduce((acc, r) => acc + (r.marksObtained ?? 0), 0);
      const totalMax = scored.reduce((acc, r) => acc + r.maxMarks, 0);
      const overallPercentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : null;
      const gpRows = scored.filter((r) => r.gradePoint !== null);
      const overallGpa =
        g.gpaEnabled && gpRows.length > 0
          ? Number((gpRows.reduce((a, r) => a + (r.gradePoint ?? 0), 0) / gpRows.length).toFixed(2))
          : null;
      return { ...g, overallPercentage, overallGpa };
    });

    res.json({ data: grouped });
  } catch (err) {
    next(err);
  }
});

// Printable PDF report card
resultsRouter.get("/report-card/:examId/:studentId", async (req, res, next) => {
  try {
    const studentId = req.params.studentId === "me" ? req.auth!.studentId ?? "" : req.params.studentId;
    if (req.auth!.role === "STUDENT" && req.auth!.studentId !== studentId) {
      return next(AppError.forbidden("Access denied."));
    }

    const [student, exam, results, settings] = await Promise.all([
      prisma.student.findUnique({ where: { id: studentId }, include: { class: true, section: true } }),
      prisma.exam.findUnique({ where: { id: req.params.examId }, include: { academicTerm: true, gradeScale: true } }),
      prisma.examResult.findMany({
        where: {
          studentId,
          examSubject: { examId: req.params.examId },
          ...(req.auth!.role === "STUDENT" ? { status: "PUBLISHED" } : {}),
        },
        include: { examSubject: { include: { subject: true } } },
        orderBy: { examSubject: { subject: { code: "asc" } } },
      }),
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
    ]);

    if (!student || !exam) return next(AppError.notFound("Report card data not found."));
    if (results.length === 0) return next(AppError.notFound("No published results available for this examination."));

    const rows = results.map((r) => ({
      subjectCode: r.examSubject.subject.code,
      subjectName: r.examSubject.subject.name,
      maxMarks: Number(r.examSubject.maxMarks),
      passingMarks: Number(r.examSubject.passingMarks),
      marksObtained: r.marksObtained !== null ? Number(r.marksObtained) : null,
      isAbsent: r.isAbsent,
      percentage: r.percentage !== null ? Number(r.percentage) : null,
      grade: r.grade,
      gradePoint: r.gradePoint !== null ? Number(r.gradePoint) : null,
      passed: r.passed,
    }));

    const scored = rows.filter((r) => !r.isAbsent && r.marksObtained !== null);
    const totalObt = scored.reduce((a, r) => a + (r.marksObtained ?? 0), 0);
    const totalMax = scored.reduce((a, r) => a + r.maxMarks, 0);
    const overallPercentage = totalMax > 0 ? (totalObt / totalMax) * 100 : null;
    const gpaEnabled = Boolean(settings?.gpaEnabled && exam.gradeScale?.gpaEnabled);
    const gpRows = scored.filter((r) => r.gradePoint !== null);
    const overallGpa = gpaEnabled && gpRows.length > 0 ? gpRows.reduce((a, r) => a + (r.gradePoint ?? 0), 0) / gpRows.length : null;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="report-card-${student.admissionNumber}.pdf"`);
    const doc = streamReportCardPdf({
      institutionName: settings?.institutionName ?? "DHASARA Academy",
      examName: exam.name,
      termName: exam.academicTerm.name,
      studentName: student.fullName,
      admissionNumber: student.admissionNumber,
      className: `${student.class.name} - ${student.section.name}`,
      gpaEnabled,
      overallPercentage,
      overallGpa,
      rows,
    });
    doc.pipe(res);
  } catch (err) {
    next(err);
  }
});
