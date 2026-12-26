import { z } from "zod";
import {
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_STATUSES,
  ATTENDANCE_STATUSES,
  EMPLOYMENT_STATUSES,
  ENROLLMENT_STATUSES,
  EXAM_STATUSES,
  EXAM_TYPES,
  FEE_CATEGORIES,
  GENDERS,
  PAYMENT_METHODS,
  ROLES,
} from "./enums";

export const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");
export const moneyStringSchema = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), "Enter a valid non-negative monetary amount (up to 2 decimals)")
  .refine((v) => Number(v) >= 0, "Amount must be non-negative");
export const positiveMoneyStringSchema = moneyStringSchema.refine(
  (v) => Number(v) > 0,
  "Amount must be greater than zero",
);

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  sortBy: z.string().trim().max(64).optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
});

// ---- Auth ----
export const loginSchema = z.object({
  identifier: z.string().trim().min(2, "Email or username is required").max(160),
  password: z.string().min(1, "Password is required").max(200),
  rememberMe: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, "Invalid reset token"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Include at least one uppercase letter")
    .regex(/[a-z]/, "Include at least one lowercase letter")
    .regex(/[0-9]/, "Include at least one number"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Include at least one uppercase letter")
    .regex(/[a-z]/, "Include at least one lowercase letter")
    .regex(/[0-9]/, "Include at least one number"),
});

export const createUserSchema = z.object({
  email: z.string().trim().email(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(60)
    .regex(/^[a-zA-Z0-9._-]+$/),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(128),
  role: z.enum(ROLES),
});

// ---- Academic Structure ----
export const departmentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  description: z.string().trim().max(500).optional().nullable(),
  headName: z.string().trim().max(120).optional().nullable(),
});

export const academicYearSchema = z.object({
  name: z.string().trim().min(4).max(50),
  startDate: dateStringSchema,
  endDate: dateStringSchema,
  isCurrent: z.boolean().optional().default(false),
});

export const academicTermSchema = z.object({
  academicYearId: z.string().min(1),
  name: z.string().trim().min(2).max(60),
  startDate: dateStringSchema,
  endDate: dateStringSchema,
  isCurrent: z.boolean().optional().default(false),
});

export const classSchema = z.object({
  departmentId: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(2).max(24).toUpperCase(),
  level: z.coerce.number().int().min(1).max(20).default(1),
});

export const sectionSchema = z.object({
  classId: z.string().min(1),
  name: z.string().trim().min(1).max(20).toUpperCase(),
  capacity: z.coerce.number().int().min(1).max(300).default(40),
});

export const subjectSchema = z.object({
  departmentId: z.string().min(1),
  classId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(24).toUpperCase(),
  credits: z.coerce.number().min(0).max(20).default(3),
  description: z.string().trim().max(500).optional().nullable(),
  isElective: z.boolean().optional().default(false),
});

export const classroomSchema = z.object({
  name: z.string().trim().min(1).max(60),
  building: z.string().trim().max(80).optional().nullable(),
  capacity: z.coerce.number().int().min(1).max(500).default(40),
});

// ---- Students ----
export const guardianSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  relationship: z.string().trim().min(2).max(40),
  phone: z.string().trim().min(7).max(24),
  email: z.string().trim().email().optional().nullable().or(z.literal("")),
  occupation: z.string().trim().max(80).optional().nullable(),
  isPrimary: z.boolean().optional().default(true),
});

export const createStudentSchema = z.object({
  admissionNumber: z.string().trim().min(3).max(40).toUpperCase(),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  username: z.string().trim().min(3).max(60).optional(),
  password: z.string().min(8).max(128).optional(),
  phone: z.string().trim().max(24).optional().nullable(),
  dateOfBirth: dateStringSchema.optional().nullable(),
  gender: z.enum(GENDERS).optional().default("PREFER_NOT_TO_SAY"),
  bloodGroup: z.string().trim().max(8).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  emergencyContact: z.string().trim().max(120).optional().nullable(),
  admissionDate: dateStringSchema,
  departmentId: z.string().min(1),
  classId: z.string().min(1),
  sectionId: z.string().min(1),
  academicYearId: z.string().min(1),
  rollNumber: z.string().trim().max(30).optional().nullable(),
  status: z.enum(ENROLLMENT_STATUSES).optional().default("ACTIVE"),
  guardian: guardianSchema.optional(),
});

export const updateStudentSchema = createStudentSchema
  .omit({ password: true, username: true, admissionNumber: true })
  .partial();

export const studentSelfUpdateSchema = z.object({
  phone: z.string().trim().max(24).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  emergencyContact: z.string().trim().max(120).optional().nullable(),
});

export const promoteStudentsSchema = z.object({
  studentIds: z.array(z.string().min(1)).min(1),
  targetAcademicYearId: z.string().min(1),
  targetClassId: z.string().min(1),
  targetSectionId: z.string().min(1),
});

// ---- Teachers ----
export const createTeacherSchema = z.object({
  employeeId: z.string().trim().min(3).max(40).toUpperCase(),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  username: z.string().trim().min(3).max(60).optional(),
  password: z.string().min(8).max(128).optional(),
  phone: z.string().trim().max(24).optional().nullable(),
  departmentId: z.string().min(1),
  designation: z.string().trim().min(2).max(80),
  qualification: z.string().trim().min(2).max(120),
  joiningDate: dateStringSchema,
  employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional().default("ACTIVE"),
  bio: z.string().trim().max(500).optional().nullable(),
});

export const updateTeacherSchema = createTeacherSchema
  .omit({ password: true, username: true, employeeId: true })
  .partial();

export const teacherAssignmentSchema = z.object({
  teacherId: z.string().min(1),
  subjectId: z.string().min(1),
  sectionId: z.string().min(1),
  academicTermId: z.string().min(1),
  isClassTeacher: z.boolean().optional().default(false),
});

// ---- Attendance ----
export const saveAttendanceSchema = z.object({
  sectionId: z.string().min(1),
  subjectId: z.string().min(1),
  academicTermId: z.string().min(1),
  sessionDate: dateStringSchema,
  sessionSlot: z.string().trim().min(1).max(30).default("PERIOD-1"),
  topic: z.string().trim().max(200).optional().nullable(),
  records: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(ATTENDANCE_STATUSES),
        remarks: z.string().trim().max(250).optional().nullable(),
      }),
    )
    .min(1),
});

// ---- Grade Scale & Exams ----
export const gradeScaleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  isDefault: z.boolean().optional().default(false),
  gpaEnabled: z.boolean().optional().default(false),
  bands: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(10),
        minPercent: z.coerce.number().min(0).max(100),
        maxPercent: z.coerce.number().min(0).max(100),
        gradePoint: z.coerce.number().min(0).max(10).nullable().optional(),
        remark: z.string().trim().max(80).optional().nullable(),
      }),
    )
    .min(1),
});

export const createExamSchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum(EXAM_TYPES),
  academicTermId: z.string().min(1),
  gradeScaleId: z.string().optional().nullable(),
  startDate: dateStringSchema,
  endDate: dateStringSchema,
  description: z.string().trim().max(500).optional().nullable(),
  status: z.enum(EXAM_STATUSES).optional().default("DRAFT"),
});

export const examSubjectSchema = z.object({
  examId: z.string().min(1),
  subjectId: z.string().min(1),
  sectionId: z.string().min(1),
  examDate: dateStringSchema,
  startTime: z.string().regex(timeRegex, "Use HH:MM 24h format"),
  endTime: z.string().regex(timeRegex, "Use HH:MM 24h format"),
  maxMarks: z.coerce.number().positive().max(1000),
  passingMarks: z.coerce.number().nonnegative().max(1000),
  invigilatorTeacherId: z.string().optional().nullable(),
});

export const saveMarksSchema = z.object({
  examSubjectId: z.string().min(1),
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        marksObtained: z.coerce.number().min(0).max(1000).nullable(),
        isAbsent: z.boolean().default(false),
        remarks: z.string().trim().max(250).optional().nullable(),
      }),
    )
    .min(1),
});

// ---- Fees & Payments ----
export const feeStructureSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.enum(FEE_CATEGORIES),
  departmentId: z.string().optional().nullable(),
  classId: z.string().optional().nullable(),
  academicTermId: z.string().min(1),
  amount: positiveMoneyStringSchema,
  dueDate: dateStringSchema,
  description: z.string().trim().max(400).optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export const generateInvoicesSchema = z.object({
  feeStructureId: z.string().min(1),
  studentIds: z.array(z.string().min(1)).optional(),
  sectionId: z.string().optional(),
  classId: z.string().optional(),
  discountAmount: moneyStringSchema.optional().default("0.00"),
  dueDate: dateStringSchema.optional(),
});

export const createInvoiceSchema = z.object({
  studentId: z.string().min(1),
  academicTermId: z.string().min(1),
  dueDate: dateStringSchema,
  discountAmount: moneyStringSchema.optional().default("0.00"),
  notes: z.string().trim().max(400).optional().nullable(),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(2).max(160),
        category: z.enum(FEE_CATEGORIES),
        quantity: z.coerce.number().int().min(1).max(100).default(1),
        unitPrice: positiveMoneyStringSchema,
      }),
    )
    .min(1),
});

export const recordPaymentSchema = z.object({
  invoiceId: z.string().min(1),
  amount: positiveMoneyStringSchema,
  method: z.enum(PAYMENT_METHODS),
  referenceNumber: z.string().trim().max(100).optional().nullable(),
  idempotencyKey: z.string().trim().min(8).max(120),
  paidAt: z.string().optional(),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const reversePaymentSchema = z.object({
  reason: z.string().trim().min(5, "Provide a reversal reason").max(400),
});

// ---- Timetable ----
export const timetableEntrySchema = z
  .object({
    academicTermId: z.string().min(1),
    sectionId: z.string().min(1),
    subjectId: z.string().min(1),
    teacherId: z.string().min(1),
    classroomId: z.string().min(1),
    dayOfWeek: z.coerce.number().int().min(1).max(6),
    startTime: z.string().regex(timeRegex, "Use HH:MM 24h format"),
    endTime: z.string().regex(timeRegex, "Use HH:MM 24h format"),
  })
  .refine((d) => d.startTime < d.endTime, {
    message: "End time must be after start time",
    path: ["endTime"],
  });

// ---- Announcements & Settings ----
export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  content: z.string().trim().min(5).max(5000),
  audience: z.enum(ANNOUNCEMENT_AUDIENCES),
  departmentId: z.string().optional().nullable(),
  sectionId: z.string().optional().nullable(),
  status: z.enum(ANNOUNCEMENT_STATUSES).optional().default("DRAFT"),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional().default("NORMAL"),
  scheduledFor: z.string().optional().nullable(),
});

export const institutionSettingsSchema = z.object({
  institutionName: z.string().trim().min(2).max(140),
  tagline: z.string().trim().max(160).optional().nullable(),
  email: z.string().trim().email().optional().nullable().or(z.literal("")),
  phone: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  website: z.string().trim().max(200).optional().nullable(),
  currency: z.string().trim().min(3).max(3).toUpperCase().default("INR"),
  timezone: z.string().trim().min(2).max(60).default("Asia/Kolkata"),
  dateFormat: z.string().trim().min(4).max(30).default("DD MMM YYYY"),
  lowAttendanceThreshold: z.coerce.number().min(1).max(100).default(75),
  lateAttendanceWeight: z.coerce.number().min(0).max(1).default(1),
  excludeExcusedAttendance: z.boolean().default(true),
  supportLowMarksThreshold: z.coerce.number().min(0).max(100).default(40),
  gpaEnabled: z.boolean().default(false),
});

export const notificationPreferencesSchema = z.object({
  examSchedule: z.boolean().default(true),
  resultPublished: z.boolean().default(true),
  feeDue: z.boolean().default(true),
  announcements: z.boolean().default(true),
  timetableUpdate: z.boolean().default(true),
  lowAttendance: z.boolean().default(true),
});

