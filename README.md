# DHASARA — Intelligent Student Management System

**Tagline:** *Education. Simplified.*

DHASARA is a full-stack, enterprise-inspired Student Management System built with **Next.js 15 (App Router)**, **Express 5**, **Prisma ORM 6**, and **PostgreSQL**. Every dashboard metric, chart, attendance session, examination result, fee invoice, payment receipt, notification, and report is backed by real relational database queries with strict role-based and record-level authorization.

---

## Problem Statement

Educational institutions frequently rely on disconnected spreadsheets, paper registers, and manual fee ledgers—leading to duplicate attendance records, delayed result publication, billing inconsistencies, scheduling conflicts, and poor visibility across academic operations.

## Solution

DHASARA replaces manual paperwork with a centralized, secure, modern ERP platform featuring dedicated portals for **Administrators**, **Teachers**, and **Students** over a unified REST API (`/api/v1`) and normalized PostgreSQL database.

---

## Key Features

- **Role-Based & Record-Level Access Control (RBAC):** Dedicated portals for `ADMIN`, `TEACHER`, and `STUDENT`. Teachers access only assigned classes/subjects; students access only their own records and **published** results.
- **Enterprise Security:** Argon2id password hashing, SHA-256 hashed server-side sessions in `HttpOnly` cookies, per-session `X-CSRF-Token` validation, Helmet headers, CORS allowlist, login rate limiting, account lockout, audit logging, CSV formula injection neutralization, and non-public authorized file uploads.
- **Executive Admin Dashboard:** 8 real database KPI cards, 6 interactive Recharts visualizations (Enrollment Area, Attendance Line, Stacked Fee Collection vs Outstanding, Grade Distribution Donut, Department Distribution, Class Performance), department & date filters, quick actions, low-attendance alerts, recent payments, and audit activity feed.
- **Student Lifecycle Management:** Full CRUD, server-side pagination, column visibility toggles, bulk select & promotion with historical enrollment preservation, archive/restore, validated CSV import/export, tabbed student profiles, secure document upload/download, and printable PDF ID cards.
- **Teacher Management:** Faculty directory, workload summaries, department & subject/section assignments.
- **Attendance Management:** Spreadsheet-style marking (`Present`, `Absent`, `Late`, `Excused`), duplicate-session prevention, configurable late weight & excused denominator policy, low-attendance alerts, and CSV/PDF report exports.
- **Examinations & Results:** Exam scheduling with conflict checks, spreadsheet-style bulk marks entry, explicit distinction between `Absent (AB)` and `0` marks, DB-configurable grading scales & optional GPA, draft vs admin-controlled publication, and printable PDF report cards.
- **Fees & Payments (Immutable Ledger):** `Decimal(12, 2)` + `decimal.js` precision arithmetic (zero floats!), INR default currency (configurable), partial payments, overdue detection, atomic transactions, idempotency keys, immutable `PaymentReversal` records, CSV exports, and printable PDF payment receipts.
- **Conflict-Free Timetable:** Weekly calendar view with backend overlap validation for teachers, classrooms, and sections (`409 TIMETABLE_CONFLICT`).
- **Announcements & Persistent Notifications:** Audience-targeted broadcasts with automatic in-app notifications, unread badge, mark-all-read, and user notification preferences.
- **Advisory Analytics & Reports:** Subject performance, section attendance comparisons, and transparent rule-based academic support indicators (explicitly advisory, not ML/AI claims) with CSV/PDF export.
- **Premium UX:** Light/Dark mode toggle, collapsible animated sidebar, responsive mobile drawer, `Ctrl+K` / `Cmd+K` command palette, skeleton states, empty/error states with retry, toast notifications, and WCAG 2.2 AA accessibility & reduced-motion support.

---

## Screenshots

| Login (Split-Screen) | Admin Executive Dashboard |
| --- | --- |
| ![Login](docs/screenshots/login-page.png) | ![Admin Dashboard](docs/screenshots/admin-dashboard.png) |

| Teacher Portal | Student Portal | Mobile (390px) |
| --- | --- | --- |
| ![Teacher](docs/screenshots/teacher-dashboard.png) | ![Student](docs/screenshots/student-dashboard.png) | ![Mobile](docs/screenshots/student-mobile.png) |

---

## System Architecture

```mermaid
flowchart LR
  Browser["Browser (Admin / Teacher / Student)"]
  Web["Next.js 15 App Router\napps/web (:3000)"]
  Proxy["Same-Origin Rewrite Proxy\n/api/v1/*"]
  API["Express 5 REST API\napps/api (:4000)"]
  Prisma["Prisma ORM 6.19.3"]
  DB[("PostgreSQL 17/16")]

  Browser -->|HttpOnly Cookies + CSRF| Web
  Web --> Proxy
  Proxy --> API
  API --> Prisma
  Prisma --> DB
```

---

## Folder Structure

```text
CODESOFT_TASKSNO_1/
├── apps/
│   ├── web/            # Next.js 15 frontend (App Router, Tailwind v4, Recharts, TanStack Query/Table)
│   └── api/            # Express 5 backend (Prisma 6, Argon2id, PDFKit, Swagger/OpenAPI)
├── packages/
│   └── shared/         # Shared Zod schemas, RBAC matrix, enums, pure domain calculators, CSV helper
├── tests/
│   ├── integration/    # Supertest API + DB integration tests
│   └── e2e/            # Playwright end-to-end tests
├── docs/               # System, DB, API, Test Report, User Guide & screenshots
├── .github/workflows/  # CI workflow
├── docker-compose.yml  # PostgreSQL + API + Web containers
├── .env.example        # Safe environment variable template
└── README.md
```

---

## Technology Stack

- **Frontend:** Next.js 15.5, React 19, TypeScript (strict), Tailwind CSS v4, Radix UI, Lucide Icons, Motion, Recharts, TanStack Query v5, TanStack Table v8, Zustand v5, React Hook Form, Zod, Sonner, cmdk, next-themes
- **Backend:** Node.js 22 LTS, Express 5, TypeScript (strict), Prisma ORM 6.19.3, PostgreSQL, Argon2id, Helmet, express-rate-limit, Pino, Decimal.js, PDFKit, Multer, Swagger UI
- **Testing & DevOps:** Vitest, Supertest, Playwright, ESLint, Prettier, Docker & Docker Compose, GitHub Actions

---

## Local Setup (Windows / macOS / Linux)

### Prerequisites
- Node.js 20+ (LTS) and npm 10+
- PostgreSQL 16+ (via Docker Compose, native PostgreSQL, or local embedded PostgreSQL)

### Option A: Docker Compose
```bash
cp .env.example .env
# Edit .env and set strong POSTGRES_PASSWORD & SESSION_SECRET
docker compose up --build -d
docker compose exec api sh -c "cd apps/api && npx prisma migrate deploy && npm run db:seed"
```

### Option B: Local Development
```bash
npm install
cp .env.example apps/api/.env
# Ensure DATABASE_URL points to your running PostgreSQL instance
npm run build -w @dhasara/shared
cd apps/api && npx prisma generate && npx prisma migrate dev && npm run db:seed && cd ../..
npm run dev
```

- **Frontend:** `http://localhost:3000`
- **Backend API:** `http://localhost:4000/api/v1`
- **Swagger / OpenAPI Docs:** `http://localhost:4000/api/docs` (also proxied at `http://localhost:3000/api/docs`)

---

## Demo Login Credentials (Local Development Only)

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@dhasara.example` | `Admin@Demo2027!` |
| Teacher | `teacher@dhasara.example` | `Teacher@Demo2027!` |
| Student | `student@dhasara.example` | `Student@Demo2027!` |

Seed dataset includes **120 students**, **12 teachers**, **4 departments**, **6 class sections**, **12 subjects**, **2 academic terms**, **95 working days of historical attendance**, published & draft exam results, paid/partial/overdue invoices, payments, conflict-free timetables, announcements, notifications, and audit logs. The seed script is idempotent and repeatable.

> Demo accounts and quick-fill selectors are disabled in production (`NODE_ENV=production` or `ENABLE_DEMO_ACCOUNTS=false`).

---

## Running Checks & Tests

```bash
npm run typecheck           # TypeScript strict checks across all workspaces
npm run test:unit           # Vitest unit tests (packages/shared)
npm run test:integration    # Supertest API + PostgreSQL integration tests
npm run test:e2e            # Playwright end-to-end tests (requires running app)
npm run build               # Production build for shared, api, and web
```

---

## Documentation Index

- [System Design](docs/SYSTEM_DESIGN.md)
- [Database Design & ER Diagram](docs/DATABASE_DESIGN.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Test & Verification Report](docs/TEST_REPORT.md)
- [User Guide](docs/USER_GUIDE.md)

## Known Limitations & Future Enhancements

- **Email delivery:** Password reset currently issues persisted reset tokens (and neutral response); SMTP/transactional email provider integration is left optional for production deployment.
- **Payment gateway:** Payments are real database-backed manual entries (Cash, UPI, Bank Transfer, Card, Cheque). Online gateway sandbox integration (e.g., Razorpay/Stripe test mode) can be added behind environment flags.
- **Multi-institution tenancy:** Designed initially for a single institution with clean relational boundaries for future `institutionId` scoping.

