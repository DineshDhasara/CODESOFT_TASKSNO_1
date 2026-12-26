import { Router } from "express";
import Decimal from "decimal.js";
import { calculateAttendanceStats, tallyAttendanceStatuses } from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { formatDateISO, parseDateOnly } from "../../lib/errors";
import { requireAuth, requireRoles } from "../../middleware/auth";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

// ---------------- Admin Dashboard ----------------
dashboardRouter.get("/admin", requireRoles("ADMIN"), async (req, res, next) => {
  try {
    const departmentId = typeof req.query.departmentId === "string" && req.query.departmentId !== "ALL"
      ? req.query.departmentId
      : undefined;
    const fromDate = typeof req.query.fromDate === "string" ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === "string" ? req.query.toDate : undefined;

    const studentFilter = { archivedAt: null, ...(departmentId ? { departmentId } : {}) };
    const [
      settings,
      totalStudents,
      activeStudents,
      totalTeachers,
      totalDepartments,
      upcomingExamsCount,
      upcomingExams,
      invoiceAgg,
      departments,
      recentPayments,
      recentLogs,
      allAttendanceSessions,
      publishedResults,
      studentsWithAttendance,
      paymentsTimeline,
    ] = await Promise.all([
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
      prisma.student.count({ where: studentFilter }),
      prisma.student.count({ where: { ...studentFilter, status: "ACTIVE" } }),
      prisma.teacher.count({ where: { archivedAt: null, ...(departmentId ? { departmentId } : {}) } }),
      prisma.department.count({ where: { archivedAt: null } }),
      prisma.exam.count({ where: { status: { in: ["SCHEDULED", "DRAFT"] }, startDate: { gte: new Date() } } }),
      prisma.exam.findMany({
        where: { status: { in: ["SCHEDULED", "DRAFT", "COMPLETED"] } },
        orderBy: { startDate: "asc" },
        take: 5,
        include: { academicTerm: { select: { name: true } }, _count: { select: { subjects: true } } },
      }),
      prisma.invoice.aggregate({
        where: departmentId ? { student: { departmentId } } : {},
        _sum: { paidAmount: true, balanceAmount: true, totalAmount: true },
      }),
      prisma.department.findMany({
        where: { archivedAt: null },
        include: {
          _count: { select: { students: { where: { archivedAt: null } }, teachers: { where: { archivedAt: null } } } },
          students: {
            where: { archivedAt: null },
            select: {
              invoices: { select: { paidAmount: true, balanceAmount: true } },
            },
          },
        },
        orderBy: { code: "asc" },
      }),
      prisma.payment.findMany({
        where: { isReversed: false, ...(departmentId ? { student: { departmentId } } : {}) },
        orderBy: { paidAt: "desc" },
        take: 6,
        include: {
          student: { select: { id: true, fullName: true, admissionNumber: true } },
        },
      }),
      prisma.auditLog.findMany({
        where: { action: { notIn: ["LOGIN_SUCCESS", "LOGOUT", "LOGIN_FAILED"] } },
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { actor: { select: { fullName: true, role: true } } },
      }),
      prisma.attendanceSession.findMany({
        where: {
          ...(departmentId ? { section: { class: { departmentId } } } : {}),
          ...(fromDate || toDate
            ? {
                sessionDate: {
                  ...(fromDate ? { gte: parseDateOnly(fromDate) } : {}),
                  ...(toDate ? { lte: parseDateOnly(toDate) } : {}),
                },
              }
            : {}),
        },
        select: {
          sessionDate: true,
          records: { select: { status: true } },
        },
        orderBy: { sessionDate: "asc" },
      }),
      prisma.examResult.findMany({
        where: {
          status: "PUBLISHED",
          ...(departmentId ? { student: { departmentId } } : {}),
        },
        select: {
          grade: true,
          percentage: true,
          isAbsent: true,
          student: { select: { class: { select: { code: true } } } },
        },
      }),
      prisma.student.findMany({
        where: { ...studentFilter, status: "ACTIVE" },
        select: {
          id: true,
          admissionNumber: true,
          fullName: true,
          section: { select: { name: true, class: { select: { code: true } } } },
          admissionDate: true,
          attendanceRecords: { select: { status: true } },
        },
      }),
      prisma.payment.findMany({
        where: { isReversed: false, ...(departmentId ? { student: { departmentId } } : {}) },
        select: { paidAt: true, amount: true },
        orderBy: { paidAt: "asc" },
      }),
    ]);

    const policy = {
      lateWeight: Number(settings?.lateAttendanceWeight ?? 1),
      excludeExcused: settings?.excludeExcusedAttendance ?? true,
      lowThresholdPercent: Number(settings?.lowAttendanceThreshold ?? 75),
    };

    // Latest date attendance rate (shows real latest session day)
    const latestSessionDate =
      allAttendanceSessions.length > 0
        ? formatDateISO(allAttendanceSessions[allAttendanceSessions.length - 1].sessionDate)
        : null;
    const latestDayStatuses = latestSessionDate
      ? allAttendanceSessions
          .filter((s) => formatDateISO(s.sessionDate) === latestSessionDate)
          .flatMap((s) => s.records.map((r) => r.status))
      : [];
    const todayAttendance = calculateAttendanceStats(tallyAttendanceStatuses(latestDayStatuses), policy);

    // Monthly attendance trend
    const monthAttMap = new Map<string, typeof latestDayStatuses>();
    for (const s of allAttendanceSessions) {
      const monthKey = formatDateISO(s.sessionDate)!.slice(0, 7);
      if (!monthAttMap.has(monthKey)) monthAttMap.set(monthKey, []);
      monthAttMap.get(monthKey)!.push(...s.records.map((r) => r.status));
    }
    const monthlyAttendanceTrend = Array.from(monthAttMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, statuses]) => {
        const stats = calculateAttendanceStats(tallyAttendanceStatuses(statuses), policy);
        return { month, label: formatMonthLabel(month), rate: stats.percentage, sessions: stats.totalSessions };
      });

    // Monthly fee collection vs outstanding stacked bar (by month of payment)
    const monthFeeMap = new Map<string, Decimal>();
    for (const p of paymentsTimeline) {
      const mk = formatDateISO(p.paidAt)!.slice(0, 7);
      monthFeeMap.set(mk, (monthFeeMap.get(mk) ?? new Decimal(0)).plus(new Decimal(p.amount)));
    }
    const feeByMonth = Array.from(monthFeeMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, collected]) => ({
        month,
        label: formatMonthLabel(month),
        collected: collected.toDecimalPlaces(2).toNumber(),
      }));

    // Enrollment trend by admission month (cumulative)
    const enrollMonths = new Map<string, number>();
    for (const st of studentsWithAttendance) {
      const mk = formatDateISO(st.admissionDate)!.slice(0, 7);
      enrollMonths.set(mk, (enrollMonths.get(mk) ?? 0) + 1);
    }
    let running = 0;
    const enrollmentTrend = Array.from(enrollMonths.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, added]) => {
        running += added;
        return { month, label: formatMonthLabel(month), added, total: running };
      });

    // Department distribution + fee breakdown
    const departmentDistribution = departments.map((d) => {
      let paid = new Decimal(0);
      let outstanding = new Decimal(0);
      for (const st of d.students) {
        for (const inv of st.invoices) {
          paid = paid.plus(new Decimal(inv.paidAmount));
          outstanding = outstanding.plus(new Decimal(inv.balanceAmount));
        }
      }
      return {
        departmentId: d.id,
        code: d.code,
        name: d.name,
        students: d._count.students,
        teachers: d._count.teachers,
        feesCollected: paid.toDecimalPlaces(2).toNumber(),
        feesOutstanding: outstanding.toDecimalPlaces(2).toNumber(),
      };
    });

    // Grade distribution donut
    const gradeOrder = ["A+", "A", "B+", "B", "C", "D", "F", "AB"];
    const gradeCounts = new Map<string, number>();
    const classPerf = new Map<string, number[]>();
    for (const r of publishedResults) {
      const g = r.grade ?? "N/A";
      gradeCounts.set(g, (gradeCounts.get(g) ?? 0) + 1);
      if (!r.isAbsent && r.percentage !== null) {
        const key = r.student.class.code;
        if (!classPerf.has(key)) classPerf.set(key, []);
        classPerf.get(key)!.push(Number(r.percentage));
      }
    }
    const gradeDistribution = gradeOrder
      .filter((g) => gradeCounts.has(g))
      .map((grade) => ({ grade, count: gradeCounts.get(grade)! }));

    const classPerformance = Array.from(classPerf.entries()).map(([classCode, pcts]) => ({
      classCode,
      averagePercent: Number((pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(2)),
      records: pcts.length,
    }));

    // Low attendance alerts
    const lowAttendanceAlerts = studentsWithAttendance
      .map((st) => {
        const stats = calculateAttendanceStats(
          tallyAttendanceStatuses(st.attendanceRecords.map((r) => r.status)),
          policy,
        );
        return {
          studentId: st.id,
          admissionNumber: st.admissionNumber,
          fullName: st.fullName,
          sectionLabel: `${st.section.class.code}-${st.section.name}`,
          percentage: stats.percentage,
          isLowAttendance: stats.isLowAttendance,
        };
      })
      .filter((s) => s.isLowAttendance)
      .sort((a, b) => (a.percentage ?? 0) - (b.percentage ?? 0))
      .slice(0, 8);

    res.json({
      data: {
        currency: settings?.currency ?? "INR",
        latestAttendanceDate: latestSessionDate,
        kpis: {
          totalStudents,
          activeStudents,
          totalTeachers,
          totalDepartments,
          todayAttendanceRate: todayAttendance.percentage,
          totalFeesCollected: invoiceAgg._sum.paidAmount?.toFixed(2) ?? "0.00",
          outstandingFees: invoiceAgg._sum.balanceAmount?.toFixed(2) ?? "0.00",
          upcomingExamsCount,
        },
        charts: {
          enrollmentTrend,
          monthlyAttendanceTrend,
          departmentDistribution,
          feeByMonth,
          gradeDistribution,
          classPerformance,
        },
        upcomingExams,
        recentPayments,
        recentActivity: recentLogs,
        lowAttendanceAlerts,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------- Teacher Dashboard ----------------
dashboardRouter.get("/teacher", requireRoles("TEACHER"), async (req, res, next) => {
  try {
    if (!req.auth!.teacherId) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Teacher profile not found" } });
    const teacherId = req.auth!.teacherId;
    const todayDayOfWeek = new Date().getDay() || 7; // 1=Mon .. 7=Sun

    const [assignments, timetable, todaySessions, exams, announcements] = await Promise.all([
      prisma.teacherAssignment.findMany({
        where: { teacherId },
        include: {
          subject: { select: { id: true, code: true, name: true } },
          section: {
            include: {
              class: { select: { id: true, code: true, name: true } },
              _count: { select: { students: { where: { archivedAt: null } } } },
            },
          },
        },
      }),
      prisma.timetableEntry.findMany({
        where: { teacherId },
        include: {
          subject: { select: { code: true, name: true } },
          section: { include: { class: { select: { code: true } } } },
          classroom: { select: { name: true } },
        },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      }),
      prisma.attendanceSession.count({
        where: {
          markedById: req.auth!.id,
          sessionDate: parseDateOnly(formatDateISO(new Date())!),
        },
      }),
      prisma.exam.findMany({
        where: { status: { in: ["SCHEDULED", "COMPLETED"] } },
        include: {
          subjects: {
            where: { invigilatorTeacherId: teacherId },
            include: {
              subject: { select: { code: true, name: true } },
              section: { include: { class: { select: { code: true } } } },
              _count: { select: { results: true } },
            },
          },
        },
        orderBy: { startDate: "asc" },
        take: 4,
      }),
      prisma.announcement.findMany({
        where: { status: "PUBLISHED", audience: { in: ["ALL", "TEACHERS"] }, archivedAt: null },
        orderBy: { publishedAt: "desc" },
        take: 4,
      }),
    ]);

    const uniqueSections = Array.from(new Set(assignments.map((a) => a.sectionId)));
    const totalStudents = await prisma.student.count({
      where: { sectionId: { in: uniqueSections }, archivedAt: null },
    });

    const todaySchedule = timetable.filter((t) => t.dayOfWeek === (todayDayOfWeek <= 6 ? todayDayOfWeek : 1));
    const marksPending = exams
      .flatMap((e) => e.subjects)
      .filter((s) => s._count.results === 0).length;

    res.json({
      data: {
        kpis: {
          assignedClasses: uniqueSections.length,
          assignedSubjects: new Set(assignments.map((a) => a.subjectId)).size,
          totalStudents,
          attendancePending: Math.max(0, todaySchedule.length - todaySessions),
          marksPending,
        },
        assignments,
        todaySchedule,
        upcomingExams: exams,
        announcements,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------- Student Dashboard ----------------
dashboardRouter.get("/student", requireRoles("STUDENT"), async (req, res, next) => {
  try {
    if (!req.auth!.studentId) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Student profile not found" } });
    const studentId = req.auth!.studentId;

    const [student, settings, attendanceRecords, publishedResults, invoices, announcements] = await Promise.all([
      prisma.student.findUnique({
        where: { id: studentId },
        include: {
          department: true,
          class: true,
          section: true,
        },
      }),
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
      prisma.attendanceRecord.findMany({
        where: { studentId },
        include: { session: { include: { subject: { select: { id: true, code: true, name: true } } } } },
        orderBy: { session: { sessionDate: "desc" } },
      }),
      prisma.examResult.findMany({
        where: { studentId, status: "PUBLISHED" },
        include: {
          examSubject: {
            include: {
              exam: { select: { id: true, name: true, startDate: true, type: true } },
              subject: { select: { code: true, name: true } },
            },
          },
        },
        orderBy: { examSubject: { exam: { startDate: "asc" } } },
      }),
      prisma.invoice.findMany({
        where: { studentId },
        orderBy: { dueDate: "asc" },
      }),
      prisma.announcement.findMany({
        where: {
          status: "PUBLISHED",
          archivedAt: null,
          OR: [{ audience: "ALL" }, { audience: "STUDENTS" }],
        },
        orderBy: { publishedAt: "desc" },
        take: 4,
      }),
    ]);

    if (!student) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Student not found" } });

    const [todayTimetable, upcomingExams] = await Promise.all([
      prisma.timetableEntry.findMany({
        where: { sectionId: student.sectionId, dayOfWeek: Math.min(6, new Date().getDay() || 1) },
        include: { subject: true, teacher: { select: { fullName: true } }, classroom: true },
        orderBy: { startTime: "asc" },
      }),
      prisma.examSubject.findMany({
        where: { sectionId: student.sectionId, exam: { status: { in: ["SCHEDULED", "COMPLETED"] } } },
        include: { exam: { select: { name: true, type: true } }, subject: { select: { code: true, name: true } } },
        orderBy: { examDate: "asc" },
        take: 5,
      }),
    ]);

    const policy = {
      lateWeight: Number(settings?.lateAttendanceWeight ?? 1),
      excludeExcused: settings?.excludeExcusedAttendance ?? true,
      lowThresholdPercent: Number(settings?.lowAttendanceThreshold ?? 75),
    };
    const overallAttendance = calculateAttendanceStats(
      tallyAttendanceStatuses(attendanceRecords.map((r) => r.status)),
      policy,
    );

    const bySub = new Map<string, { code: string; name: string; statuses: typeof attendanceRecords[number]["status"][] }>();
    for (const r of attendanceRecords) {
      const s = r.session.subject;
      if (!bySub.has(s.id)) bySub.set(s.id, { code: s.code, name: s.name, statuses: [] });
      bySub.get(s.id)!.statuses.push(r.status);
    }

    const outstandingBalance = invoices.reduce(
      (acc, i) => acc.plus(new Decimal(i.balanceAmount)),
      new Decimal(0),
    );
    const nextDueInvoice = invoices.find((i) => Number(i.balanceAmount) > 0) ?? null;

    // Performance trend grouped by exam
    const examTrendMap = new Map<string, { name: string; pcts: number[] }>();
    for (const r of publishedResults) {
      if (r.isAbsent || r.percentage === null) continue;
      const ex = r.examSubject.exam;
      if (!examTrendMap.has(ex.id)) examTrendMap.set(ex.id, { name: ex.name.split("—")[0].trim(), pcts: [] });
      examTrendMap.get(ex.id)!.pcts.push(Number(r.percentage));
    }
    const performanceTrend = Array.from(examTrendMap.values()).map((e) => ({
      exam: e.name,
      percentage: Number((e.pcts.reduce((a, b) => a + b, 0) / e.pcts.length).toFixed(2)),
    }));

    res.json({
      data: {
        currency: settings?.currency ?? "INR",
        student: {
          id: student.id,
          fullName: student.fullName,
          admissionNumber: student.admissionNumber,
          department: student.department.name,
          className: `${student.class.name} - ${student.section.name}`,
        },
        overallAttendance,
        subjectAttendance: Array.from(bySub.values()).map((s) => ({
          code: s.code,
          name: s.name,
          ...calculateAttendanceStats(tallyAttendanceStatuses(s.statuses), policy),
        })),
        latestResults: publishedResults.slice(-6).reverse(),
        performanceTrend,
        todayTimetable,
        upcomingExams,
        outstandingBalance: outstandingBalance.toFixed(2),
        nextDueDate: nextDueInvoice ? formatDateISO(nextDueInvoice.dueDate) : null,
        announcements,
      },
    });
  } catch (err) {
    next(err);
  }
});

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${names[Number(m) - 1] ?? m} ${y.slice(2)}`;
}

