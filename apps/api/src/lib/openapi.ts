export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "DHASARA REST API",
    version: "1.0.0",
    description:
      "Intelligent Student Management System API. Uses HttpOnly session cookies plus X-CSRF-Token header for state-changing requests.",
  },
  servers: [{ url: "/api/v1", description: "Versioned REST API v1" }],
  tags: [
    { name: "Auth", description: "Session authentication, password reset & CSRF" },
    { name: "Dashboard", description: "Role-specific real-time database KPIs and charts" },
    { name: "Students", description: "Student lifecycle, CSV import/export, ID cards, promotions" },
    { name: "Teachers", description: "Faculty directory, profiles & assignments" },
    { name: "Academics", description: "Departments, years, terms, classes, sections, subjects, classrooms, grade scales" },
    { name: "Attendance", description: "Session marking, analytics, low-attendance alerts, PDF/CSV export" },
    { name: "Exams", description: "Exam scheduling & conflict checks" },
    { name: "Results", description: "Bulk marks entry, draft/published enforcement, PDF report cards" },
    { name: "Fees", description: "Fee structures, invoices, atomic payments, reversals & PDF receipts" },
    { name: "Timetable", description: "Weekly schedules with backend overlap conflict detection" },
    { name: "Announcements", description: "Role-targeted institutional announcements" },
    { name: "Notifications", description: "Persistent in-app notifications & preferences" },
    { name: "Reports", description: "Analytics overview & threshold-based advisory support indicators" },
    { name: "Settings", description: "Institution settings, users & audit logs" },
  ],
  paths: {
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Sign in with email or username",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["identifier", "password"],
                properties: {
                  identifier: { type: "string", example: "admin@dhasara.example" },
                  password: { type: "string", example: "Admin@Demo2027!" },
                  rememberMe: { type: "boolean", default: false },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Authenticated session cookie issued + CSRF token returned" },
          "401": { description: "Invalid credentials" },
          "429": { description: "Rate limited" },
        },
      },
    },
    "/auth/me": {
      get: { tags: ["Auth"], summary: "Return current user and CSRF token", responses: { "200": { description: "Active session user" }, "401": { description: "Not authenticated" } } },
    },
    "/auth/logout": {
      post: { tags: ["Auth"], summary: "Revoke active session and clear cookie", responses: { "200": { description: "Logged out" } } },
    },
    "/dashboard/admin": { get: { tags: ["Dashboard"], summary: "Admin KPIs, charts, alerts & recent activity (ADMIN only)", responses: { "200": { description: "Dashboard payload" } } } },
    "/dashboard/teacher": { get: { tags: ["Dashboard"], summary: "Teacher schedule & workload portal (TEACHER only)", responses: { "200": { description: "Dashboard payload" } } } },
    "/dashboard/student": { get: { tags: ["Dashboard"], summary: "Student portal summary (STUDENT only)", responses: { "200": { description: "Dashboard payload" } } } },
    "/students": {
      get: { tags: ["Students"], summary: "Paginated, filterable student directory", responses: { "200": { description: "Student page" } } },
      post: { tags: ["Students"], summary: "Enroll new student (ADMIN only)", responses: { "201": { description: "Created student" } } },
    },
    "/students/{id}": {
      get: { tags: ["Students"], summary: "Full student profile (RBAC & record-level enforced)", responses: { "200": { description: "Student profile" } } },
      patch: { tags: ["Students"], summary: "Update student details (ADMIN only)", responses: { "200": { description: "Updated student" } } },
    },
    "/students/{id}/id-card": { get: { tags: ["Students"], summary: "Stream printable student ID card PDF", responses: { "200": { description: "PDF stream" } } } },
    "/teachers": {
      get: { tags: ["Teachers"], summary: "List teachers", responses: { "200": { description: "Teacher page" } } },
      post: { tags: ["Teachers"], summary: "Create teacher (ADMIN only)", responses: { "201": { description: "Created teacher" } } },
    },
    "/attendance/sessions": {
      get: { tags: ["Attendance"], summary: "List attendance sessions", responses: { "200": { description: "Sessions" } } },
      post: { tags: ["Attendance"], summary: "Save/update session attendance (idempotent per slot)", responses: { "201": { description: "Saved" } } },
    },
    "/attendance/analytics": { get: { tags: ["Attendance"], summary: "Attendance analytics & low-attendance alerts (supports ?format=csv|pdf)", responses: { "200": { description: "Analytics" } } } },
    "/exams": {
      get: { tags: ["Exams"], summary: "List examinations", responses: { "200": { description: "Exams" } } },
      post: { tags: ["Exams"], summary: "Create examination (ADMIN only)", responses: { "201": { description: "Created exam" } } },
    },
    "/exams/{id}/status": { patch: { tags: ["Exams"], summary: "Transition exam status and publish results (ADMIN only)", responses: { "200": { description: "Updated exam" } } } },
    "/results/marks": { post: { tags: ["Results"], summary: "Save marks in bulk (validates 0..max, handles absent separately)", responses: { "200": { description: "Saved marks count" } } } },
    "/results/student/{studentId}": { get: { tags: ["Results"], summary: "View student results (students see PUBLISHED only)", responses: { "200": { description: "Grouped results" } } } },
    "/fees/invoices": {
      get: { tags: ["Fees"], summary: "List invoices (ADMIN: all, STUDENT: own)", responses: { "200": { description: "Invoices" } } },
      post: { tags: ["Fees"], summary: "Create invoice (ADMIN only)", responses: { "201": { description: "Created invoice" } } },
    },
    "/fees/payments": {
      get: { tags: ["Fees"], summary: "List payments", responses: { "200": { description: "Payments" } } },
      post: { tags: ["Fees"], summary: "Record atomic idempotent payment (ADMIN only)", responses: { "201": { description: "Payment & updated invoice" } } },
    },
    "/fees/payments/{id}/reverse": { post: { tags: ["Fees"], summary: "Create immutable payment reversal record (ADMIN only)", responses: { "200": { description: "Reversal" } } } },
    "/fees/payments/{id}/receipt": { get: { tags: ["Fees"], summary: "Stream printable payment receipt PDF", responses: { "200": { description: "PDF stream" } } } },
    "/timetable": {
      get: { tags: ["Timetable"], summary: "List weekly timetable entries", responses: { "200": { description: "Timetable" } } },
      post: { tags: ["Timetable"], summary: "Create timetable slot with backend conflict detection (ADMIN only)", responses: { "201": { description: "Created slot" }, "409": { description: "Conflict detected" } } },
    },
    "/announcements": {
      get: { tags: ["Announcements"], summary: "List announcements targeted to current user", responses: { "200": { description: "Announcements" } } },
      post: { tags: ["Announcements"], summary: "Create/publish announcement (ADMIN only)", responses: { "201": { description: "Created" } } },
    },
    "/notifications": { get: { tags: ["Notifications"], summary: "List current user notifications & unread count", responses: { "200": { description: "Notifications" } } } },
    "/reports/support-indicators": { get: { tags: ["Reports"], summary: "Rule-based advisory academic support indicators (?format=csv|pdf)", responses: { "200": { description: "Flagged students" } } } },
    "/reports/overview": { get: { tags: ["Reports"], summary: "Full analytics overview (ADMIN only)", responses: { "200": { description: "Overview" } } } },
    "/settings": {
      get: { tags: ["Settings"], summary: "Read institutional settings", responses: { "200": { description: "Settings" } } },
      patch: { tags: ["Settings"], summary: "Update institutional settings (ADMIN only)", responses: { "200": { description: "Updated" } } },
    },
  },
};

