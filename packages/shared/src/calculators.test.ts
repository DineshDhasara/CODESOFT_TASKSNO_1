import { describe, it, expect } from "vitest";
import {
  calculateAttendanceStats,
  computeExamResult,
  calculateInvoiceBalance,
  detectTimetableConflicts,
  hasPermission,
  PERMISSIONS,
  escapeCsvCell,
  loginSchema,
} from "./index";

describe("DHASARA shared domain calculators", () => {
  it("calculates attendance with late weight and excused exclusion", () => {
    const res = calculateAttendanceStats(
      { present: 15, late: 2, excused: 3, absent: 3 },
      { lateWeight: 1, excludeExcused: true, lowThresholdPercent: 75 },
    );
    expect(res.totalSessions).toBe(23);
    expect(res.effectiveSessions).toBe(20);
    expect(res.percentage).toBe(85);
    expect(res.isLowAttendance).toBe(false);
  });

  it("handles half-credit late weight and flags low attendance", () => {
    const res = calculateAttendanceStats(
      { present: 10, late: 4, excused: 0, absent: 6 },
      { lateWeight: 0.5, excludeExcused: true, lowThresholdPercent: 75 },
    );
    expect(res.attendedCredit).toBe(12);
    expect(res.percentage).toBe(60);
    expect(res.isLowAttendance).toBe(true);
  });

  it("returns null percentage (not 0) when effective sessions is zero", () => {
    const res = calculateAttendanceStats({ present: 0, late: 0, excused: 2, absent: 0 });
    expect(res.percentage).toBeNull();
    expect(res.isLowAttendance).toBe(false);
  });

  it("computes exam grades and distinguishes absent from zero marks", () => {
    const bands = [
      { label: "A+", minPercent: 90, maxPercent: 100, gradePoint: 10 },
      { label: "F", minPercent: 0, maxPercent: 39.99, gradePoint: 0 },
    ];
    const zeroResult = computeExamResult({
      marksObtained: 0,
      maxMarks: 100,
      passingMarks: 40,
      isAbsent: false,
      gradeBands: bands,
      gpaEnabled: true,
    });
    expect(zeroResult.percentage).toBe(0);
    expect(zeroResult.grade).toBe("F");
    expect(zeroResult.passed).toBe(false);

    const absentResult = computeExamResult({
      marksObtained: null,
      maxMarks: 100,
      passingMarks: 40,
      isAbsent: true,
      gradeBands: bands,
      gpaEnabled: true,
    });
    expect(absentResult.percentage).toBeNull();
    expect(absentResult.grade).toBe("AB");
    expect(absentResult.gradePoint).toBeNull();
  });

  it("hides GPA when gpaEnabled is false", () => {
    const res = computeExamResult({
      marksObtained: 95,
      maxMarks: 100,
      passingMarks: 40,
      isAbsent: false,
      gradeBands: [{ label: "A+", minPercent: 90, maxPercent: 100, gradePoint: 10 }],
      gpaEnabled: false,
    });
    expect(res.grade).toBe("A+");
    expect(res.gradePoint).toBeNull();
  });

  it("computes invoice balances with exact decimal arithmetic", () => {
    const res = calculateInvoiceBalance({
      items: [
        { unitPrice: "0.10", quantity: 1 },
        { unitPrice: "0.20", quantity: 1 },
      ],
      netPaidAmount: "0.10",
      dueDate: "2027-06-01",
      now: new Date("2026-12-25T00:00:00Z"),
    });
    expect(res.subtotal).toBe("0.30");
    expect(res.balanceAmount).toBe("0.20");
    expect(res.status).toBe("PARTIALLY_PAID");
  });

  it("detects overdue unpaid invoices accurately", () => {
    const res = calculateInvoiceBalance({
      items: [{ unitPrice: "5000.00", quantity: 1 }],
      netPaidAmount: "0.00",
      dueDate: "2026-11-01",
      now: new Date("2026-12-25T00:00:00Z"),
    });
    expect(res.status).toBe("OVERDUE");
  });

  it("detects teacher, classroom, and section timetable conflicts", () => {
    const conflicts = detectTimetableConflicts(
      { dayOfWeek: 1, startTime: "09:30", endTime: "10:30", teacherId: "t1", classroomId: "r1", sectionId: "s1" },
      [{ id: "e1", dayOfWeek: 1, startTime: "09:00", endTime: "10:00", teacherId: "t1", classroomId: "r2", sectionId: "s2" }],
    );
    expect(conflicts.some((c) => c.type === "TEACHER")).toBe(true);
    expect(conflicts.some((c) => c.type === "CLASSROOM")).toBe(false);
  });

  it("enforces RBAC permission matrix strictly", () => {
    expect(hasPermission("ADMIN", PERMISSIONS.PAYMENTS_RECORD)).toBe(true);
    expect(hasPermission("TEACHER", PERMISSIONS.PAYMENTS_RECORD)).toBe(false);
    expect(hasPermission("STUDENT", PERMISSIONS.RESULTS_ENTER_ALL)).toBe(false);
    expect(hasPermission("STUDENT", PERMISSIONS.RESULTS_READ_SELF_PUBLISHED)).toBe(true);
  });

  it("neutralizes CSV formula injection", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+123")).toBe("'+123");
    expect(escapeCsvCell("Normal")).toBe("Normal");
  });

  it("validates login schema input", () => {
    expect(loginSchema.safeParse({ identifier: "a", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ identifier: "admin@dhasara.example", password: "secret" }).success).toBe(true);
  });
});

