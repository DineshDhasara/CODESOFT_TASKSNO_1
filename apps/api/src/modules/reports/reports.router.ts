import { Router } from "express";
import Decimal from "decimal.js";
import { calculateAttendanceStats, tallyAttendanceStatuses, buildCsv } from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { streamSummaryReportPdf } from "../../lib/pdf";
import { requireAuth, requireRoles, getTeacherAssignedSectionIds } from "../../middleware/auth";

export const reportsRouter = Router();
reportsRouter.use(requireAuth);
reportsRouter.use(requireRoles("ADMIN", "TEACHER"));

// Academic support indicator (transparent threshold-based advisory flags — NOT AI/ML!)
reportsRouter.get("/support-indicators", async (req, res, next) => {
  try {
    const departmentId = typeof req.query.departmentId === "string" && req.query.departmentId !== "ALL"
      ? req.query.departmentId
      : undefined;

    const settings = await prisma.institutionSettings.findUnique({ where: { id: "default" } });
    const attThreshold = Number(settings?.lowAttendanceThreshold ?? 75);
    const marksThreshold = Number(settings?.supportLowMarksThreshold ?? 40);
    const policy = {
      lateWeight: Number(settings?.lateAttendanceWeight ?? 1),
      excludeExcused: settings?.excludeExcusedAttendance ?? true,
      lowThresholdPercent: attThreshold,
    };

    const studentWhere: import("@prisma/client").Prisma.StudentWhereInput = { archivedAt: null, status: "ACTIVE" };
    if (departmentId) studentWhere.departmentId = departmentId;
    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      const assigned = await getTeacherAssignedSectionIds(req.auth!.teacherId);
      studentWhere.sectionId = { in: assigned };
    }

    const students = await prisma.student.findMany({
      where: studentWhere,
      include: {
        department: { select: { code: true } },
        section: { include: { class: { select: { code: true } } } },
        attendanceRecords: { select: { status: true } },
        examResults: {
          where: { status: "PUBLISHED", isAbsent: false, percentage: { not: null } },
          select: { percentage: true },
        },
      },
    });

    const flagged = students
      .map((st) => {
        const att = calculateAttendanceStats(
          tallyAttendanceStatuses(st.attendanceRecords.map((r) => r.status)),
          policy,
        );
        const pcts = st.examResults.map((r) => Number(r.percentage));
        const avgMarks = pcts.length > 0 ? Number((pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(2)) : null;

        const reasons: string[] = [];
        if (att.percentage !== null && att.percentage < attThreshold) {
          reasons.push(`Attendance ${att.percentage.toFixed(1)}% is below configured ${attThreshold}% threshold`);
        }
        if (avgMarks !== null && avgMarks < marksThreshold) {
          reasons.push(`Average published score ${avgMarks.toFixed(1)}% is below ${marksThreshold}% threshold`);
        }

        return {
          studentId: st.id,
          admissionNumber: st.admissionNumber,
          fullName: st.fullName,
          departmentCode: st.department.code,
          sectionLabel: `${st.section.class.code}-${st.section.name}`,
          attendancePercent: att.percentage,
          averageMarksPercent: avgMarks,
          reasons,
          severity: reasons.length >= 2 ? "HIGH" : reasons.length === 1 ? "ADVISORY" : "NONE",
        };
      })
      .filter((s) => s.reasons.length > 0)
      .sort((a, b) => b.reasons.length - a.reasons.length || (a.attendancePercent ?? 100) - (b.attendancePercent ?? 100));

    if (req.query.format === "csv") {
      const csv = buildCsv(
        ["Admission No", "Student", "Section", "Attendance %", "Avg Score %", "Severity", "Advisory Reason"],
        flagged.map((f) => [
          f.admissionNumber,
          f.fullName,
          f.sectionLabel,
          f.attendancePercent ?? "N/A",
          f.averageMarksPercent ?? "N/A",
          f.severity,
          f.reasons.join("; "),
        ]),
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="academic-support-indicators.csv"`);
      return res.send(csv);
    }

    if (req.query.format === "pdf") {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="academic-support-report.pdf"`);
      const doc = streamSummaryReportPdf({
        title: "ACADEMIC SUPPORT ADVISORY REPORT",
        subtitle: `Thresholds — Attendance < ${attThreshold}%, Avg Score < ${marksThreshold}% (Advisory only)`,
        headers: ["Admission", "Student", "Section", "Att %", "Marks %", "Severity", "Reasons"],
        rows: flagged.map((f) => [
          f.admissionNumber,
          f.fullName,
          f.sectionLabel,
          f.attendancePercent !== null ? `${f.attendancePercent}%` : "N/A",
          f.averageMarksPercent !== null ? `${f.averageMarksPercent}%` : "N/A",
          f.severity,
          f.reasons.join(" | "),
        ]),
      });
      return doc.pipe(res);
    }

    res.json({
      data: {
        thresholds: { attendance: attThreshold, marks: marksThreshold },
        disclaimer: "Rule-based advisory indicators using configured institutional thresholds. Not an automated disciplinary decision or predictive ML model.",
        items: flagged,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Comprehensive Analytics Overview (Admin only for full financial + teacher summaries)
reportsRouter.get("/overview", requireRoles("ADMIN"), async (req, res, next) => {
  try {
    const departmentId = typeof req.query.departmentId === "string" && req.query.departmentId !== "ALL"
      ? req.query.departmentId
      : undefined;

    const [subjects, sections, teachers, invoices] = await Promise.all([
      prisma.subject.findMany({
        where: { archivedAt: null, ...(departmentId ? { departmentId } : {}) },
        include: {
          examSubjects: {
            include: {
              results: {
                where: { status: "PUBLISHED", isAbsent: false, percentage: { not: null } },
                select: { percentage: true, passed: true },
              },
            },
          },
        },
      }),
      prisma.section.findMany({
        where: { archivedAt: null, ...(departmentId ? { class: { departmentId } } : {}) },
        include: {
          class: { select: { code: true } },
          attendanceSessions: { include: { records: { select: { status: true } } } },
        },
      }),
      prisma.teacher.findMany({
        where: { archivedAt: null, ...(departmentId ? { departmentId } : {}) },
        include: {
          department: { select: { code: true } },
          _count: { select: { assignments: true, timetableEntries: true } },
        },
      }),
      prisma.invoice.findMany({
        where: departmentId ? { student: { departmentId } } : {},
        select: { status: true, totalAmount: true, paidAmount: true, balanceAmount: true },
      }),
    ]);

    const subjectPerformance = subjects.map((sub) => {
      const results = sub.examSubjects.flatMap((es) => es.results);
      const avg = results.length > 0
        ? Number((results.reduce((a, r) => a + Number(r.percentage), 0) / results.length).toFixed(2))
        : null;
      const passRate = results.length > 0
        ? Number(((results.filter((r) => r.passed).length / results.length) * 100).toFixed(2))
        : null;
      return { code: sub.code, name: sub.name, avgPercent: avg, passRate, entries: results.length };
    });

    const sectionAttendance = sections.map((sec) => {
      const statuses = sec.attendanceSessions.flatMap((s) => s.records.map((r) => r.status));
      const stats = calculateAttendanceStats(tallyAttendanceStatuses(statuses));
      return {
        section: `${sec.class.code}-${sec.name}`,
        rate: stats.percentage,
        sessions: sec.attendanceSessions.length,
      };
    });

    const feeStatusBreakdown = new Map<string, { count: number; total: Decimal }>();
    for (const inv of invoices) {
      const prev = feeStatusBreakdown.get(inv.status) ?? { count: 0, total: new Decimal(0) };
      feeStatusBreakdown.set(inv.status, {
        count: prev.count + 1,
        total: prev.total.plus(new Decimal(inv.totalAmount)),
      });
    }

    res.json({
      data: {
        subjectPerformance,
        sectionAttendance,
        teacherWorkload: teachers.map((t) => ({
          employeeId: t.employeeId,
          fullName: t.fullName,
          department: t.department.code,
          designation: t.designation,
          assignments: t._count.assignments,
          weeklyPeriods: t._count.timetableEntries,
        })),
        feeStatusSummary: Array.from(feeStatusBreakdown.entries()).map(([status, v]) => ({
          status,
          count: v.count,
          totalAmount: v.total.toFixed(2),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

