export const ROLES = ["ADMIN", "TEACHER", "STUDENT"] as const;
export type Role = (typeof ROLES)[number];

export const ENROLLMENT_STATUSES = [
  "ACTIVE",
  "GRADUATED",
  "TRANSFERRED",
  "SUSPENDED",
  "ARCHIVED",
] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const EMPLOYMENT_STATUSES = ["ACTIVE", "ON_LEAVE", "RESIGNED", "ARCHIVED"] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "LATE", "EXCUSED"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const EXAM_TYPES = [
  "INTERNAL",
  "MIDTERM",
  "SEMESTER",
  "PRACTICAL",
  "FINAL",
] as const;
export type ExamType = (typeof EXAM_TYPES)[number];

export const EXAM_STATUSES = ["DRAFT", "SCHEDULED", "COMPLETED", "PUBLISHED"] as const;
export type ExamStatus = (typeof EXAM_STATUSES)[number];

export const RESULT_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type ResultStatus = (typeof RESULT_STATUSES)[number];

export const FEE_CATEGORIES = [
  "TUITION",
  "ADMISSION",
  "EXAMINATION",
  "LABORATORY",
  "LIBRARY",
  "TRANSPORT",
  "OTHER",
] as const;
export type FeeCategory = (typeof FEE_CATEGORIES)[number];

export const INVOICE_STATUSES = [
  "UNPAID",
  "PARTIALLY_PAID",
  "PAID",
  "OVERDUE",
  "CANCELLED",
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const PAYMENT_METHODS = ["CASH", "BANK_TRANSFER", "UPI", "CHEQUE", "CARD"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ANNOUNCEMENT_AUDIENCES = [
  "ALL",
  "TEACHERS",
  "STUDENTS",
  "DEPARTMENT",
  "CLASS_SECTION",
] as const;
export type AnnouncementAudience = (typeof ANNOUNCEMENT_AUDIENCES)[number];

export const ANNOUNCEMENT_STATUSES = ["DRAFT", "SCHEDULED", "PUBLISHED", "ARCHIVED"] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  "EXAM_SCHEDULE",
  "RESULT_PUBLISHED",
  "FEE_DUE",
  "ANNOUNCEMENT",
  "TIMETABLE_UPDATE",
  "LOW_ATTENDANCE",
  "PAYMENT_RECEIVED",
  "SYSTEM",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const GENDERS = ["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"] as const;
export type Gender = (typeof GENDERS)[number];

export const DAYS_OF_WEEK = [
  { value: 1, label: "Monday", short: "Mon" },
  { value: 2, label: "Tuesday", short: "Tue" },
  { value: 3, label: "Wednesday", short: "Wed" },
  { value: 4, label: "Thursday", short: "Thu" },
  { value: 5, label: "Friday", short: "Fri" },
  { value: 6, label: "Saturday", short: "Sat" },
] as const;

export const DAY_NAME_MAP: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

