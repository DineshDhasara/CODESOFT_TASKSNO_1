import type { Role } from "./enums";

export const PERMISSIONS = {
  // Dashboard & Analytics
  DASHBOARD_ADMIN_VIEW: "dashboard:admin:view",
  DASHBOARD_TEACHER_VIEW: "dashboard:teacher:view",
  DASHBOARD_STUDENT_VIEW: "dashboard:student:view",
  REPORTS_VIEW_ALL: "reports:view:all",
  REPORTS_VIEW_ASSIGNED: "reports:view:assigned",
  REPORTS_EXPORT: "reports:export",

  // People
  STUDENTS_READ_ALL: "students:read:all",
  STUDENTS_READ_ASSIGNED: "students:read:assigned",
  STUDENTS_READ_SELF: "students:read:self",
  STUDENTS_WRITE: "students:write",
  STUDENTS_ARCHIVE: "students:archive",
  STUDENTS_PROMOTE: "students:promote",
  STUDENTS_IMPORT: "students:import",

  TEACHERS_READ_ALL: "teachers:read:all",
  TEACHERS_READ_SELF: "teachers:read:self",
  TEACHERS_WRITE: "teachers:write",
  TEACHERS_ASSIGN: "teachers:assign",

  // Academic Structure
  ACADEMICS_READ: "academics:read",
  ACADEMICS_WRITE: "academics:write",

  // Attendance
  ATTENDANCE_MARK_ALL: "attendance:mark:all",
  ATTENDANCE_MARK_ASSIGNED: "attendance:mark:assigned",
  ATTENDANCE_READ_ALL: "attendance:read:all",
  ATTENDANCE_READ_ASSIGNED: "attendance:read:assigned",
  ATTENDANCE_READ_SELF: "attendance:read:self",

  // Exams & Results
  EXAMS_READ: "exams:read",
  EXAMS_WRITE: "exams:write",
  EXAMS_PUBLISH: "exams:publish",
  RESULTS_ENTER_ALL: "results:enter:all",
  RESULTS_ENTER_ASSIGNED: "results:enter:assigned",
  RESULTS_PUBLISH: "results:publish",
  RESULTS_READ_ALL: "results:read:all",
  RESULTS_READ_ASSIGNED: "results:read:assigned",
  RESULTS_READ_SELF_PUBLISHED: "results:read:self:published",

  // Fees & Payments
  FEES_READ_ALL: "fees:read:all",
  FEES_READ_SELF: "fees:read:self",
  FEES_WRITE: "fees:write",
  PAYMENTS_RECORD: "payments:record",
  PAYMENTS_REVERSE: "payments:reverse",

  // Timetable
  TIMETABLE_READ: "timetable:read",
  TIMETABLE_WRITE: "timetable:write",

  // Communications
  ANNOUNCEMENTS_READ: "announcements:read",
  ANNOUNCEMENTS_WRITE: "announcements:write",
  NOTIFICATIONS_SELF: "notifications:self",

  // Admin & Security
  USERS_MANAGE: "users:manage",
  SETTINGS_MANAGE: "settings:manage",
  AUDIT_LOGS_READ: "audit_logs:read",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  ADMIN: Object.values(PERMISSIONS),
  TEACHER: [
    PERMISSIONS.DASHBOARD_TEACHER_VIEW,
    PERMISSIONS.REPORTS_VIEW_ASSIGNED,
    PERMISSIONS.REPORTS_EXPORT,
    PERMISSIONS.STUDENTS_READ_ASSIGNED,
    PERMISSIONS.TEACHERS_READ_SELF,
    PERMISSIONS.ACADEMICS_READ,
    PERMISSIONS.ATTENDANCE_MARK_ASSIGNED,
    PERMISSIONS.ATTENDANCE_READ_ASSIGNED,
    PERMISSIONS.EXAMS_READ,
    PERMISSIONS.RESULTS_ENTER_ASSIGNED,
    PERMISSIONS.RESULTS_READ_ASSIGNED,
    PERMISSIONS.TIMETABLE_READ,
    PERMISSIONS.ANNOUNCEMENTS_READ,
    PERMISSIONS.NOTIFICATIONS_SELF,
  ],
  STUDENT: [
    PERMISSIONS.DASHBOARD_STUDENT_VIEW,
    PERMISSIONS.STUDENTS_READ_SELF,
    PERMISSIONS.ACADEMICS_READ,
    PERMISSIONS.ATTENDANCE_READ_SELF,
    PERMISSIONS.EXAMS_READ,
    PERMISSIONS.RESULTS_READ_SELF_PUBLISHED,
    PERMISSIONS.FEES_READ_SELF,
    PERMISSIONS.TIMETABLE_READ,
    PERMISSIONS.ANNOUNCEMENTS_READ,
    PERMISSIONS.NOTIFICATIONS_SELF,
  ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getDashboardPathForRole(role: Role): string {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "TEACHER":
      return "/teacher";
    case "STUDENT":
      return "/student";
  }
}

