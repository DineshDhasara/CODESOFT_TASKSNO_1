import { Router } from "express";
import {
  saveAttendanceSchema,
  calculateAttendanceStats,
  tallyAttendanceStatuses,
  buildCsv,
} from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { AppError, formatDateISO, parseDateOnly } from "../../lib/errors";
import { recordAudit } from "../../lib/audit";
import { createNotificationsForUsers } from "../../lib/notify";
import { streamSummaryReportPdf } from "../../lib/pdf";
import {
  requireAuth,
  requireRoles,
  getTeacherAssignedSectionIds,
  isTeacherAssignedToSubjectSection,
} from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const attendanceRouter = Router();
attendanceRouter.use(requireAuth);

// List attendance sessions (Admin: all, Teacher: assigned, Student: own section)
attendanceRouter.get("/sessions", async (req, res, next) => {
  try {
    const sectionId = typeof req.query.sectionId === "string" ? req.query.sectionId : undefined;
    const subjectId = typeof req.query.subjectId === "string" ? req.query.subjectId : undefined;
    const fromDate = typeof req.query.fromDate === "string" ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === "string" ? req.query.toDate : undefined;

    const where: import("@prisma/client").Prisma.AttendanceSessionWhereInput = {};
    if (sectionId) where.sectionId = sectionId;
    if (subjectId) where.subjectId = subjectId;
    if (fromDate || toDate) {
      where.sessionDate = {
        ...(fromDate ? { gte: parseDateOnly(fromDate) } : {}),
        ...(toDate ? { lte: parseDateOnly(toDate) } : {}),
      };
    }

    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      const assignedIds = await getTeacherAssignedSectionIds(req.auth!.teacherId);
      where.sectionId = sectionId && assignedIds.includes(sectionId) ? sectionId : { in: assignedIds };
    } else if (req.auth!.role === "STUDENT" && req.auth!.studentId) {
      const st = await prisma.student.findUnique({ where: { id: req.auth!.studentId }, select: { sectionId: true } });
      if (!st) return res.json({ data: [] });
      where.sectionId = st.sectionId;
    }

    const sessions = await prisma.attendanceSession.findMany({
      where,
      orderBy: [{ sessionDate: "desc" }, { sessionSlot: "asc" }],
      take: 100,
      include: {
        section: { include: { class: { select: { id: true, code: true, name: true } } } },
        subject: { select: { id: true, code: true, name: true } },
        markedBy: { select: { id: true, fullName: true } },
        records: { select: { status: true } },
      },
    });

    const enriched = sessions.map((s) => ({
      id: s.id,
      sectionId: s.sectionId,
      sectionLabel: `${s.section.class.code}-${s.section.name}`,
      subjectId: s.subjectId,
      subjectCode: s.subject.code,
      subjectName: s.subject.name,
      academicTermId: s.academicTermId,
      sessionDate: formatDateISO(s.sessionDate),
      sessionSlot: s.sessionSlot,
      topic: s.topic,
      markedByName: s.markedBy.fullName,
      counts: tallyAttendanceStatuses(s.records.map((r) => r.status)),
      totalRecords: s.records.length,
    }));

    res.json({ data: enriched });
  } catch (err) {
    next(err);
  }
});

// Get roster + existing session marks for marking UI
attendanceRouter.get("/roster", requireRoles("ADMIN", "TEACHER"), async (req, res, next) => {
  try {
    const sectionId = String(req.query.sectionId || "");
    const subjectId = String(req.query.subjectId || "");
    const sessionDate = String(req.query.sessionDate || formatDateISO(new Date()));
    const sessionSlot = String(req.query.sessionSlot || "PERIOD-1");

    if (!sectionId || !subjectId) {
      return next(AppError.badRequest("sectionId and subjectId are required"));
    }

    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      const ok = await isTeacherAssignedToSubjectSection(req.auth!.teacherId, subjectId, sectionId);
      if (!ok) {
        return next(AppError.forbidden("You are not assigned to this class section and subject."));
      }
    }

    const [students, existing] = await Promise.all([
      prisma.student.findMany({
        where: { sectionId, archivedAt: null, status: "ACTIVE" },
        orderBy: [{ rollNumber: "asc" }, { fullName: "asc" }],
        select: { id: true, admissionNumber: true, rollNumber: true, fullName: true },
      }),
      prisma.attendanceSession.findUnique({
        where: {
          sectionId_subjectId_sessionDate_sessionSlot: {
            sectionId,
            subjectId,
            sessionDate: parseDateOnly(sessionDate),
            sessionSlot,
          },
        },
        include: { records: true },
      }),
    ]);

    const recordMap = new Map(existing?.records.map((r) => [r.studentId, r]) ?? []);

    res.json({
      data: {
        sessionId: existing?.id ?? null,
        sessionDate,
        sessionSlot,
        topic: existing?.topic ?? "",
        isUpdate: Boolean(existing),
        students: students.map((st) => ({
          ...st,
          status: recordMap.get(st.id)?.status ?? "PRESENT",
          remarks: recordMap.get(st.id)?.remarks ?? "",
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Save / upsert attendance session (prevents duplicates cleanly)
attendanceRouter.post("/sessions", requireRoles("ADMIN", "TEACHER"), validateBody(saveAttendanceSchema), async (req, res, next) => {
  try {
    const { sectionId, subjectId, academicTermId, sessionDate, sessionSlot, topic, records } = req.body;

    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      const ok = await isTeacherAssignedToSubjectSection(req.auth!.teacherId, subjectId, sectionId);
      if (!ok) {
        return next(AppError.forbidden("You are not authorized to mark attendance for this subject/section."));
      }
    }

    const dt = parseDateOnly(sessionDate);
    const seen = new Set<string>();
    for (const r of records) {
      if (seen.has(r.studentId)) {
        return next(AppError.badRequest("Duplicate student entry in attendance payload."));
      }
      seen.add(r.studentId);
    }

    // Verify all students belong to this section
    const validStudents = await prisma.student.findMany({
      where: { id: { in: Array.from(seen) }, sectionId, archivedAt: null },
      select: { id: true, userId: true, fullName: true },
    });
    if (validStudents.length !== seen.size) {
      return next(AppError.badRequest("One or more students do not belong to the selected section."));
    }

    const saved = await prisma.$transaction(async (tx) => {
      const session = await tx.attendanceSession.upsert({
        where: {
          sectionId_subjectId_sessionDate_sessionSlot: {
            sectionId,
            subjectId,
            sessionDate: dt,
            sessionSlot,
          },
        },
        update: { topic: topic ?? null, markedById: req.auth!.id },
        create: {
          sectionId,
          subjectId,
          academicTermId,
          sessionDate: dt,
          sessionSlot,
          topic: topic ?? null,
          markedById: req.auth!.id,
        },
      });

      for (const r of records) {
        await tx.attendanceRecord.upsert({
          where: { sessionId_studentId: { sessionId: session.id, studentId: r.studentId } },
          update: { status: r.status, remarks: r.remarks ?? null },
          create: {
            sessionId: session.id,
            studentId: r.studentId,
            status: r.status,
            remarks: r.remarks ?? null,
          },
        });
      }

      return session;
    });

    // Notify absent students softly (non-blocking)
    const absentIds = new Set(records.filter((r: { status: string }) => r.status === "ABSENT").map((r: { studentId: string }) => r.studentId));
    const absentUserIds = validStudents.filter((s) => absentIds.has(s.id)).map((s) => s.userId);
    if (absentUserIds.length > 0) {
      createNotificationsForUsers({
        userIds: absentUserIds,
        type: "LOW_ATTENDANCE",
        title: `Marked absent on ${sessionDate}`,
        message: `You were recorded as absent for ${sessionSlot}. Review your attendance log if you have an approved leave.`,
        linkUrl: "/student/attendance",
      }).catch(() => {});
    }

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "ATTENDANCE_SAVED",
      entityType: "AttendanceSession",
      entityId: saved.id,
      summary: `Saved attendance for ${records.length} students on ${sessionDate} (${sessionSlot})`,
      ipAddress: req.ip,
    });

    res.status(201).json({
      data: {
        sessionId: saved.id,
        sessionDate,
        sessionSlot,
        savedCount: records.length,
        counts: tallyAttendanceStatuses(records.map((r: { status: import("@dhasara/shared").AttendanceStatus }) => r.status)),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Student's own attendance (calendar + subject-wise)
attendanceRouter.get("/my-summary", requireRoles("STUDENT"), async (req, res, next) => {
  try {
    if (!req.auth!.studentId) return next(AppError.notFound("Student profile not found"));
    const [records, settings] = await Promise.all([
      prisma.attendanceRecord.findMany({
        where: { studentId: req.auth!.studentId },
        include: {
          session: {
            include: {
              subject: { select: { id: true, code: true, name: true } },
            },
          },
        },
        orderBy: { session: { sessionDate: "desc" } },
      }),
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
    ]);

    const policy = {
      lateWeight: Number(settings?.lateAttendanceWeight ?? 1),
      excludeExcused: settings?.excludeExcusedAttendance ?? true,
      lowThresholdPercent: Number(settings?.lowAttendanceThreshold ?? 75),
    };

    const overall = calculateAttendanceStats(tallyAttendanceStatuses(records.map((r) => r.status)), policy);
    const bySubject = new Map<string, { code: string; name: string; statuses: typeof records[number]["status"][] }>();
    const byDate = new Map<string, { date: string; present: number; absent: number; late: number; excused: number }>();

    for (const r of records) {
      const sub = r.session.subject;
      if (!bySubject.has(sub.id)) bySubject.set(sub.id, { code: sub.code, name: sub.name, statuses: [] });
      bySubject.get(sub.id)!.statuses.push(r.status);

      const d = formatDateISO(r.session.sessionDate)!;
      if (!byDate.has(d)) byDate.set(d, { date: d, present: 0, absent: 0, late: 0, excused: 0 });
      const entry = byDate.get(d)!;
      if (r.status === "PRESENT") entry.present += 1;
      else if (r.status === "ABSENT") entry.absent += 1;
      else if (r.status === "LATE") entry.late += 1;
      else entry.excused += 1;
    }

    res.json({
      data: {
        policy,
        overall,
        bySubject: Array.from(bySubject.values()).map((s) => ({
          code: s.code,
          name: s.name,
          ...calculateAttendanceStats(tallyAttendanceStatuses(s.statuses), policy),
        })),
        calendar: Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date)),
        recentRecords: records.slice(0, 60).map((r) => ({
          id: r.id,
          date: formatDateISO(r.session.sessionDate),
          slot: r.session.sessionSlot,
          subjectCode: r.session.subject.code,
          subjectName: r.session.subject.name,
          status: r.status,
          remarks: r.remarks,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Attendance summary analytics & low attendance alerts (Admin & Teacher)
attendanceRouter.get("/analytics", requireRoles("ADMIN", "TEACHER"), async (req, res, next) => {
  try {
    const sectionId = typeof req.query.sectionId === "string" ? req.query.sectionId : undefined;
    const fromDate = typeof req.query.fromDate === "string" ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === "string" ? req.query.toDate : undefined;

    const settings = await prisma.institutionSettings.findUnique({ where: { id: "default" } });
    const policy = {
      lateWeight: Number(settings?.lateAttendanceWeight ?? 1),
      excludeExcused: settings?.excludeExcusedAttendance ?? true,
      lowThresholdPercent: Number(settings?.lowAttendanceThreshold ?? 75),
    };

    const studentWhere: import("@prisma/client").Prisma.StudentWhereInput = { archivedAt: null, status: "ACTIVE" };
    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      const assigned = await getTeacherAssignedSectionIds(req.auth!.teacherId);
      studentWhere.sectionId = sectionId && assigned.includes(sectionId) ? sectionId : { in: assigned };
    } else if (sectionId) {
      studentWhere.sectionId = sectionId;
    }

    const students = await prisma.student.findMany({
      where: studentWhere,
      include: {
        section: { include: { class: { select: { code: true } } } },
        attendanceRecords: {
          where: {
            session: {
              ...(fromDate || toDate
                ? {
                    sessionDate: {
                      ...(fromDate ? { gte: parseDateOnly(fromDate) } : {}),
                      ...(toDate ? { lte: parseDateOnly(toDate) } : {}),
                    },
                  }
                : {}),
            },
          },
          select: { status: true },
        },
      },
    });

    const studentSummaries = students.map((st) => {
      const stats = calculateAttendanceStats(
        tallyAttendanceStatuses(st.attendanceRecords.map((r) => r.status)),
        policy,
      );
      return {
        studentId: st.id,
        admissionNumber: st.admissionNumber,
        fullName: st.fullName,
        sectionLabel: `${st.section.class.code}-${st.section.name}`,
        ...stats,
      };
    });

    const lowAttendance = studentSummaries
      .filter((s) => s.isLowAttendance)
      .sort((a, b) => (a.percentage ?? 0) - (b.percentage ?? 0));

    // Export CSV or PDF if requested
    if (req.query.format === "csv") {
      const csv = buildCsv(
        ["Admission No", "Student Name", "Section", "Present", "Late", "Excused", "Absent", "Effective Sessions", "Percentage", "Low Attendance"],
        studentSummaries.map((s) => [
          s.admissionNumber,
          s.fullName,
          s.sectionLabel,
          s.present,
          s.late,
          s.excused,
          s.absent,
          s.effectiveSessions,
          s.percentage !== null ? `${s.percentage}%` : "N/A",
          s.isLowAttendance ? "YES" : "NO",
        ]),
      );
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="attendance-report.csv"`);
      return res.send(csv);
    }

    if (req.query.format === "pdf") {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="attendance-report.pdf"`);
      const doc = streamSummaryReportPdf({
        title: "ATTENDANCE SUMMARY REPORT",
        subtitle: `Threshold: ${policy.lowThresholdPercent}% • Late weight: ${policy.lateWeight} • Excused excluded: ${policy.excludeExcused ? "Yes" : "No"}`,
        headers: ["Admission", "Student", "Section", "Pres.", "Late", "Exc.", "Abs.", "Rate %"],
        rows: studentSummaries.map((s) => [
          s.admissionNumber,
          s.fullName,
          s.sectionLabel,
          s.present,
          s.late,
          s.excused,
          s.absent,
          s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "N/A",
        ]),
      });
      return doc.pipe(res);
    }

    res.json({
      data: {
        policy,
        students: studentSummaries,
        lowAttendanceAlerts: lowAttendance,
      },
    });
  } catch (err) {
    next(err);
  }
});

