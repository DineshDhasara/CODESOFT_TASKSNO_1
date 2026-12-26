import Decimal from "decimal.js";
import type { AttendanceStatus, InvoiceStatus } from "./enums";

// Configure Decimal.js for high-precision financial arithmetic
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export interface AttendanceCounts {
  present: number;
  absent: number;
  late: number;
  excused: number;
}

export interface AttendancePolicy {
  /** Weight given to LATE toward attended sessions (e.g., 1.0 = full credit, 0.5 = half credit). Default: 1.0 */
  lateWeight?: number;
  /** Whether EXCUSED sessions are excluded from denominator (effective total). Default: true */
  excludeExcused?: boolean;
  /** Threshold percentage below which a student triggers a low-attendance warning. Default: 75 */
  lowThresholdPercent?: number;
}

export interface AttendanceCalculationResult extends AttendanceCounts {
  totalSessions: number;
  effectiveSessions: number;
  attendedCredit: number;
  percentage: number | null;
  isLowAttendance: boolean;
}

/**
 * Attendance Calculation Policy:
 * - PRESENT counts as 1.0 attended session.
 * - LATE counts as `lateWeight` (default 1.0, configurable e.g. 0.5) attended session.
 * - EXCUSED is excluded from the denominator when `excludeExcused` is true (default),
 *   so approved medical/institutional leave does not penalize the student's rate.
 * - ABSENT counts as 0.0 toward attended sessions.
 * - If effectiveSessions === 0, percentage is `null` (distinct from 0%).
 */
export function calculateAttendanceStats(
  counts: AttendanceCounts,
  policy: AttendancePolicy = {},
): AttendanceCalculationResult {
  const lateWeight = policy.lateWeight ?? 1.0;
  const excludeExcused = policy.excludeExcused ?? true;
  const lowThresholdPercent = policy.lowThresholdPercent ?? 75;

  const totalSessions = counts.present + counts.absent + counts.late + counts.excused;
  const effectiveSessions = excludeExcused
    ? counts.present + counts.absent + counts.late
    : totalSessions;

  const attendedCredit = new Decimal(counts.present)
    .plus(new Decimal(counts.late).times(lateWeight))
    .plus(excludeExcused ? 0 : counts.excused)
    .toNumber();

  if (effectiveSessions <= 0) {
    return {
      ...counts,
      totalSessions,
      effectiveSessions: 0,
      attendedCredit: 0,
      percentage: null,
      isLowAttendance: false,
    };
  }

  const percentage = new Decimal(attendedCredit)
    .dividedBy(effectiveSessions)
    .times(100)
    .toDecimalPlaces(2)
    .toNumber();

  return {
    ...counts,
    totalSessions,
    effectiveSessions,
    attendedCredit,
    percentage,
    isLowAttendance: percentage < lowThresholdPercent,
  };
}

export function tallyAttendanceStatuses(statuses: AttendanceStatus[]): AttendanceCounts {
  const counts: AttendanceCounts = { present: 0, absent: 0, late: 0, excused: 0 };
  for (const s of statuses) {
    if (s === "PRESENT") counts.present += 1;
    else if (s === "ABSENT") counts.absent += 1;
    else if (s === "LATE") counts.late += 1;
    else if (s === "EXCUSED") counts.excused += 1;
  }
  return counts;
}

export interface GradeBand {
  label: string;
  minPercent: number;
  maxPercent: number;
  gradePoint: number | null;
  remark?: string | null;
}

export interface ComputedResult {
  percentage: number | null;
  grade: string | null;
  gradePoint: number | null;
  passed: boolean;
}

/**
 * Computes percentage, configurable grade label, optional GPA point (only when grading policy
 * explicitly configures grade points), and pass/fail status.
 * Absent students are strictly distinguished from students scoring 0.
 */
export function computeExamResult(params: {
  marksObtained: number | string | null;
  maxMarks: number | string;
  passingMarks: number | string;
  isAbsent: boolean;
  gradeBands: GradeBand[];
  gpaEnabled: boolean;
}): ComputedResult {
  if (params.isAbsent || params.marksObtained === null) {
    return {
      percentage: null,
      grade: params.isAbsent ? "AB" : null,
      gradePoint: null,
      passed: false,
    };
  }

  const max = new Decimal(params.maxMarks);
  const marks = new Decimal(params.marksObtained);
  const passing = new Decimal(params.passingMarks);

  if (max.lte(0)) {
    return { percentage: null, grade: null, gradePoint: null, passed: false };
  }

  const percentage = marks.dividedBy(max).times(100).toDecimalPlaces(2).toNumber();
  const passed = marks.gte(passing);

  const sortedBands = [...params.gradeBands].sort((a, b) => b.minPercent - a.minPercent);
  const matched = sortedBands.find(
    (b) => percentage >= b.minPercent && percentage <= b.maxPercent,
  ) ?? sortedBands.find((b) => percentage >= b.minPercent);

  return {
    percentage,
    grade: matched ? matched.label : null,
    gradePoint:
      params.gpaEnabled && matched && matched.gradePoint !== null && matched.gradePoint !== undefined
        ? new Decimal(matched.gradePoint).toDecimalPlaces(2).toNumber()
        : null,
    passed,
  };
}

/** Exact decimal addition helper returning 2-decimal string */
export function addMoney(...values: Array<string | number | Decimal>): string {
  return values
    .reduce<Decimal>((acc, v) => acc.plus(new Decimal(v || 0)), new Decimal(0))
    .toDecimalPlaces(2)
    .toFixed(2);
}

/** Exact decimal subtraction helper returning 2-decimal string */
export function subtractMoney(a: string | number | Decimal, b: string | number | Decimal): string {
  return new Decimal(a || 0).minus(new Decimal(b || 0)).toDecimalPlaces(2).toFixed(2);
}

/** Exact decimal multiplication helper returning 2-decimal string */
export function multiplyMoney(a: string | number | Decimal, b: string | number | Decimal): string {
  return new Decimal(a || 0).times(new Decimal(b || 0)).toDecimalPlaces(2).toFixed(2);
}

export interface InvoiceBalanceSummary {
  subtotal: string;
  discountAmount: string;
  totalAmount: string;
  paidAmount: string;
  balanceAmount: string;
  status: InvoiceStatus;
}

export function calculateInvoiceBalance(params: {
  items: Array<{ unitPrice: string | number; quantity?: number }>;
  discountAmount?: string | number;
  netPaidAmount: string | number;
  dueDate: Date | string;
  isCancelled?: boolean;
  now?: Date;
}): InvoiceBalanceSummary {
  const subtotalDec = params.items.reduce(
    (acc, item) => acc.plus(new Decimal(item.unitPrice).times(item.quantity ?? 1)),
    new Decimal(0),
  );
  const discountDec = Decimal.min(new Decimal(params.discountAmount ?? 0), subtotalDec);
  const totalDec = Decimal.max(subtotalDec.minus(discountDec), new Decimal(0));
  const paidDec = Decimal.max(new Decimal(params.netPaidAmount ?? 0), new Decimal(0));
  const balanceDec = Decimal.max(totalDec.minus(paidDec), new Decimal(0));

  let status: InvoiceStatus;
  if (params.isCancelled) {
    status = "CANCELLED";
  } else if (balanceDec.eq(0) && totalDec.gt(0)) {
    status = "PAID";
  } else if (paidDec.gt(0) && balanceDec.gt(0)) {
    const due = new Date(params.dueDate);
    const now = params.now ?? new Date();
    // Compare date-only in UTC baseline
    const dueDay = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
    const nowDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    status = dueDay < nowDay ? "OVERDUE" : "PARTIALLY_PAID";
  } else {
    const due = new Date(params.dueDate);
    const now = params.now ?? new Date();
    const dueDay = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
    const nowDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    status = totalDec.gt(0) && dueDay < nowDay ? "OVERDUE" : "UNPAID";
  }

  return {
    subtotal: subtotalDec.toDecimalPlaces(2).toFixed(2),
    discountAmount: discountDec.toDecimalPlaces(2).toFixed(2),
    totalAmount: totalDec.toDecimalPlaces(2).toFixed(2),
    paidAmount: paidDec.toDecimalPlaces(2).toFixed(2),
    balanceAmount: balanceDec.toDecimalPlaces(2).toFixed(2),
    status,
  };
}

export function timeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    throw new Error(`Invalid time format: ${hhmm}`);
  }
  return h * 60 + m;
}

export function timeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);
  return a1 < b2 && b1 < a2;
}

export interface TimetableSlot {
  id?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  teacherId: string;
  classroomId: string;
  sectionId: string;
  subjectName?: string;
  teacherName?: string;
  classroomName?: string;
  sectionName?: string;
}

export interface TimetableConflict {
  type: "TEACHER" | "CLASSROOM" | "SECTION";
  conflictingEntryId?: string;
  message: string;
}

export function detectTimetableConflicts(
  candidate: TimetableSlot,
  existing: TimetableSlot[],
): TimetableConflict[] {
  const conflicts: TimetableConflict[] = [];
  for (const entry of existing) {
    if (candidate.id && entry.id === candidate.id) continue;
    if (entry.dayOfWeek !== candidate.dayOfWeek) continue;
    if (!timeRangesOverlap(candidate.startTime, candidate.endTime, entry.startTime, entry.endTime)) {
      continue;
    }

    if (entry.teacherId === candidate.teacherId) {
      conflicts.push({
        type: "TEACHER",
        conflictingEntryId: entry.id,
        message: `Teacher is already scheduled (${entry.startTime}-${entry.endTime}${entry.subjectName ? `, ${entry.subjectName}` : ""}).`,
      });
    }
    if (entry.classroomId === candidate.classroomId) {
      conflicts.push({
        type: "CLASSROOM",
        conflictingEntryId: entry.id,
        message: `Classroom is already occupied (${entry.startTime}-${entry.endTime}${entry.classroomName ? `, ${entry.classroomName}` : ""}).`,
      });
    }
    if (entry.sectionId === candidate.sectionId) {
      conflicts.push({
        type: "SECTION",
        conflictingEntryId: entry.id,
        message: `Class section already has a scheduled period (${entry.startTime}-${entry.endTime}${entry.subjectName ? `, ${entry.subjectName}` : ""}).`,
      });
    }
  }
  return conflicts;
}

export function formatCurrency(
  amount: string | number,
  currency = "INR",
  locale = "en-IN",
): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "—";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

