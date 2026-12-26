# DHASARA — User Guide

## Local Demo Accounts (Development Only)

| Role | Email | Password | Portal |
| --- | --- | --- | --- |
| Administrator | `admin@dhasara.example` | `Admin@Demo2027!` | `/admin` |
| Teacher | `teacher@dhasara.example` | `Teacher@Demo2027!` | `/teacher` |
| Student | `student@dhasara.example` | `Student@Demo2027!` | `/student` |

> Demo accounts and the login page quick-fill selector are automatically disabled when `NODE_ENV=production` or `ENABLE_DEMO_ACCOUNTS=false`.

## Role Workflows

### Administrator
1. **Executive Overview (`/admin`):** Filter live KPIs and charts by department and date range; inspect low-attendance alerts and recent audit activity.
2. **Students (`/admin/students`):** Add students, import validated CSV files, export CSV, select rows to promote to the next academic year, archive/restore records, download printable PDF ID cards, and manage documents inside each student's tabbed profile.
3. **Teachers (`/admin/teachers`):** Add faculty, inspect teaching workload, and assign subjects & class sections per term.
4. **Attendance, Exams & Results:** Mark sessions, create examinations, manage bulk marks entry, and click **Publish Results** to release results to students with automatic in-app notifications.
5. **Fees & Payments (`/admin/fees`):** Record partial or full payments in INR (atomic & idempotent), print PDF receipts, or record immutable reversals when corrections are needed.
6. **Timetable (`/admin/timetable`):** Build conflict-free schedules — overlapping teachers, classrooms, or sections are blocked server-side.
7. **Analytics & Reports (`/admin/reports`):** View subject performance, section attendance, and rule-based advisory support indicators with CSV/PDF export.

### Teacher
- View assigned classes and students only (record-level enforced).
- Mark daily attendance (`Present`, `Absent`, `Late`, `Excused`) and enter draft marks for assigned subjects.
- Check personal teaching timetable and targeted announcements.

### Student
- Read-only access to personal academic and financial records.
- View overall and subject-wise attendance, **published-only** examination results, printable PDF report cards, ID card PDF, weekly timetable, fee invoices, and payment receipts.
- Update permitted contact details (phone, address, emergency contact) and notification preferences.

## Keyboard Shortcuts
- **`Ctrl+K` / `Cmd+K`**: Open Command Palette to jump between modules or toggle dark/light theme.

