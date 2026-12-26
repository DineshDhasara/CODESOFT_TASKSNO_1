<div align="center">

# DHASARA
### Intelligent Student Management System

**Education. Simplified.**

A secure, database-driven academic ERP designed to connect administration, teaching, attendance, examinations, finance, and student services in one unified platform.

[![Next.js](https://img.shields.io/badge/Next.js-15.5-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Express](https://img.shields.io/badge/Express-5-303030?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.19.3-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](https://playwright.dev/)

[**Explore Features**](#core-features) · [**Quick Start**](#quick-start) · [**Architecture**](#system-architecture) · [**Demo Accounts**](#demo-accounts) · [**Documentation**](#documentation)

[Repository](https://github.com/DineshDhasara/CODESOFT_TASKSNO_1) • [Report an Issue](https://github.com/DineshDhasara/CODESOFT_TASKSNO_1/issues)

</div>

---

<a name="table-of-contents"></a>

## 📑 Table of Contents

- [Overview](#overview)
- [Why DHASARA?](#why-dhasara)
- [Platform at a Glance](#platform-at-a-glance)
- [Role-Based Portals](#role-based-portals)
- [Core Features](#core-features)
- [Screenshots](#screenshots)
- [System Architecture](#system-architecture)
- [Database Design](#database-design)
- [Technology Stack](#technology-stack)
- [Security and Privacy](#security-and-privacy)
- [Repository Structure](#repository-structure)
- [Quick Start](#quick-start)
- [Environment Configuration](#environment-configuration)
- [Demo Accounts](#demo-accounts)
- [API and Documentation](#api-and-documentation)
- [Testing and Code Quality](#testing-and-code-quality)
- [Production Deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)
- [Limitations and Roadmap](#limitations-and-roadmap)
- [Contributing](#contributing)
- [Author](#author)

<a name="overview"></a>

## 🌐 Overview

**DHASARA** is a full-stack, enterprise-inspired Student Management System (SMS/ERP) for educational institutions. It brings academic and administrative processes together using a modern Next.js frontend, a versioned Express REST API, Prisma ORM, and a normalized PostgreSQL database.

Instead of static dashboard mockups, metrics, charts, attendance sessions, results, invoices, receipts, notifications, and reports are backed by relational database queries. Dedicated Administrator, Teacher, and Student portals enforce role-based and record-level authorization.

> [!NOTE]
> The platform's academic support indicators use transparent, configurable rules. They are advisory aids, not machine-learning predictions or automated decisions about students.

<a name="why-dhasara"></a>

## 🎯 Why DHASARA?

| The problem | The DHASARA solution |
| :--- | :--- |
| Disconnected spreadsheets and paper registers | Centralized relational records and consistent workflows |
| Duplicate or inaccurate attendance | Validated sessions, unique records, and configurable policies |
| Delayed or inconsistently published results | Draft, review, and administrator-controlled publication |
| Unreconciled fee ledgers | Precise decimal arithmetic, partial payments, and immutable reversals |
| Conflicting class schedules | Server-side overlap validation |
| Limited operational visibility | Filterable dashboards, analytics, and exportable reports |
| Unauthorized access to sensitive records | Role-based permissions and resource-level checks |

<a name="platform-at-a-glance"></a>

## 📊 Platform at a Glance

<div align="center">

| 3 | 8 | 6 | 120 | 12 |
| :---: | :---: | :---: | :---: | :---: |
| User roles | Dashboard KPIs | Dashboard charts | Seed students | Seed teachers |

| 4 | 6 | 12 | 2 | 95 |
| :---: | :---: | :---: | :---: | :---: |
| Seed departments | Seed sections | Seed subjects | Seed academic terms | Historical attendance days |

</div>

The student, faculty, department, section, subject, term, and attendance figures describe the **development seed dataset**, not real institutional enrollment.

### What makes this project different?

- Real relational data and server-generated metrics.
- Explicit academic and financial domain rules rather than frontend-only validation.
- Clear separation of application layers, reusable shared types, and validation schemas.
- Secure sessions, CSRF protection, role-specific data access, and audit trails.
- Reproducible database migrations, local demo data, and automated testing.

<a name="role-based-portals"></a>

## 👥 Role-Based Portals

| Capability | 🛡️ Administrator | 👨‍🏫 Teacher | 🎓 Student |
| :--- | :---: | :---: | :---: |
| Executive dashboard | Institution-wide | Assigned academic scope | Personal overview |
| Student records | Manage | Assigned scope | Own records |
| Faculty and assignments | Manage | Own / assigned scope | — |
| Attendance | View and administer | Mark assigned classes | Own attendance |
| Marks and examinations | Manage and publish | Assigned classes/subjects | Own published results |
| Fees and receipts | Administer | — | Own records |
| Timetable | Manage | Assigned schedule | Own schedule |
| Announcements | Authorized broadcasts | Authorized access | Relevant announcements |
| Reports | Authorized institution data | Assigned scope | Own available reports |
| Audit logs | Authorized administrative access | — | — |

This is a high-level capability summary. The backend RBAC matrix and resource-level checks determine actual permissions on every protected operation.

<a name="core-features"></a>

## ✨ Core Features

<details open>
<summary><b>01 · Executive Admin Dashboard</b></summary>

- Eight real database KPI cards with department and date filters.
- Six interactive Recharts visualizations: enrollment area, attendance trend, stacked fee collection/outstanding, grade distribution, department distribution, and class performance.
- Quick actions, low-attendance alerts, recent payments, and audit activity.
- Server-backed aggregation rather than hard-coded charts.

</details>

<details>
<summary><b>02 · Student Lifecycle Management</b></summary>

- Create, read, update, archive, and restore student records.
- Server-side pagination, column visibility, bulk selection, and promotion.
- Historical enrollment preservation and validated CSV import/export.
- Tabbed student profiles, authorized document upload/download, and printable PDF ID cards.

</details>

<details>
<summary><b>03 · Teacher and Faculty Management</b></summary>

- Faculty directory and teacher workload summaries.
- Department, subject, and section assignment management.
- Record-level access boundaries based on teaching assignments.

</details>

<details>
<summary><b>04 · Attendance Management</b></summary>

- Spreadsheet-style marking: Present, Absent, Late, and Excused.
- Duplicate session prevention and configurable late-status weighting.
- Configurable excused-status denominator policy, low-attendance alerts, and CSV/PDF reports.

</details>

<details>
<summary><b>05 · Examinations, Grades and Results</b></summary>

- Exam scheduling with conflict checks.
- Bulk marks entry with explicit Absent (AB) versus zero-mark distinction.
- Database-configurable grading scale and optional GPA.
- Draft results, administrator-controlled publication, and printable PDF report cards.
- Students access only their own published results.

</details>

<details>
<summary><b>06 · Fees, Payments and Immutable Ledger</b></summary>

- PostgreSQL Decimal(12, 2) storage and decimal.js arithmetic, avoiding binary floating-point calculations for money.
- Configurable currency (INR by default), invoices, partial payments, and overdue detection.
- Atomic transactions, idempotency keys, and immutable PaymentReversal records.
- Manual payments through Cash, UPI, Bank Transfer, Card, or Cheque.
- CSV exports and printable PDF receipts.

</details>

<details>
<summary><b>07 · Conflict-Free Timetable</b></summary>

- Weekly calendar interface.
- Backend overlap validation for teachers, classrooms, and class sections.
- HTTP 409 with the application error code TIMETABLE_CONFLICT when a scheduling conflict is detected.

</details>

<details>
<summary><b>08 · Announcements and Notifications</b></summary>

- Audience-targeted announcements with persistent in-app notifications.
- Unread badges, mark-all-read, and per-user notification preferences.

</details>

<details>
<summary><b>09 · Analytics and Reports</b></summary>

- Subject performance analysis and section attendance comparisons.
- Rule-based academic support indicators with clear, advisory-only interpretation.
- CSV and PDF exports for authorized reports, with CSV formula-injection neutralization.

</details>

<details>
<summary><b>10 · Modern, Accessible User Experience</b></summary>

- Responsive mobile drawer, animated collapsible sidebar, and light/dark themes.
- Command palette through Ctrl+K (Windows/Linux) or Cmd+K (macOS).
- Skeleton loaders, empty/error states with retry, and toast notifications.
- WCAG 2.2 AA-oriented accessibility practices and reduced-motion support; formal conformance should be verified separately.

</details>

<a name="screenshots"></a>

## 🖼️ Screenshots

The application provides the following views. See the [documentation directory](./docs/) for available screenshots.

| 💻 Desktop | 📱 Responsive |
| :--- | :--- |
| Split-screen login | Mobile navigation (390px) |
| Admin executive dashboard | Responsive academic views |
| Teacher portal | Mobile attendance and records |
| Student portal | Mobile student dashboard |

<!--
SCREENSHOT GALLERY — maintainer setup:
Add your actual PNG/JPG screenshots to docs/screenshots/ (or use their existing paths).
Verify the filenames, then uncomment and adapt this HTML gallery.

<table>
  <tr>
    <td align="center"><b>Login</b><br><img src="docs/screenshots/login.png" alt="DHASARA split-screen login" width="440"></td>
    <td align="center"><b>Executive Dashboard</b><br><img src="docs/screenshots/admin-dashboard.png" alt="Admin executive dashboard showing academic KPIs" width="440"></td>
  </tr>
  <tr>
    <td align="center"><b>Teacher Portal</b><br><img src="docs/screenshots/teacher-portal.png" alt="Teacher portal" width="440"></td>
    <td align="center"><b>Student Portal</b><br><img src="docs/screenshots/student-portal.png" alt="Student portal" width="440"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><b>Mobile View (390px)</b><br><img src="docs/screenshots/mobile.png" alt="Responsive mobile dashboard" width="250"></td>
  </tr>
</table>
-->

<a name="system-architecture"></a>

## 🏗️ System Architecture

A modular monorepo keeps the user interface, API, shared validation, and persistence layers separate.

```mermaid
flowchart TD
    A["Administrator"] --> WEB
    T["Teacher"] --> WEB
    S["Student"] --> WEB

    subgraph Frontend ["Presentation layer"]
        WEB["Next.js 15 / React 19"]
        UI["Role-specific portals and dashboards"]
        WEB --> UI
    end

    subgraph Backend ["Application layer"]
        API["Express 5 REST API /api/v1"]
        SECURITY["Session authentication, CSRF, RBAC, record checks"]
        SERVICES["Academic, attendance, exam, finance and notification services"]
        API --> SECURITY --> SERVICES
    end

    SHARED["Shared package: Zod, enums, RBAC and domain calculations"]
    WEB -.-> SHARED
    API -.-> SHARED
    UI <-->|"HTTPS JSON requests"| API
    SERVICES --> ORM["Prisma ORM"]
    ORM --> DB[("PostgreSQL")]
    SERVICES --> REPORTS["Authorized files, CSV and PDF"]
```

### Example: Attendance workflow

```mermaid
sequenceDiagram
    actor Teacher
    participant Web as Teacher Portal
    participant API as Express API
    participant DB as PostgreSQL
    Teacher->>Web: Choose assigned class and date
    Web->>API: Request class and attendance session
    API->>API: Validate session and assignment
    API->>DB: Read authorized records
    DB-->>API: Student list / session
    API-->>Web: Attendance data
    Teacher->>Web: Mark and submit attendance
    Web->>API: Submit with CSRF token
    API->>API: Validate permissions and attendance policy
    API->>DB: Persist validated session and records
    DB-->>API: Commit or reject duplicate
    API-->>Web: Success or actionable error
```

The diagrams illustrate architectural responsibilities and a representative workflow, not a verbatim trace of every API route.

<a name="database-design"></a>

## 🗄️ Database Design

PostgreSQL is the source of truth for academic, financial, and operational records. Prisma defines the relational model and migrations.

| Domain | Principal records and relationships |
| :--- | :--- |
| Identity | Users, roles, sessions, reset tokens, audit activity |
| People | Students, teachers, departments, teaching assignments |
| Academics | Academic terms, sections, subjects, historical enrollments |
| Attendance | Sessions and per-student attendance records |
| Assessments | Exams, marks, grading scales, results and publication status |
| Finance | Fee invoices, payments and payment reversals |
| Scheduling | Sections, teachers, subjects, classrooms and timetable entries |
| Communication | Announcements, notifications and user preferences |

<details>
<summary><b>View conceptual entity relationships</b></summary>

```mermaid
erDiagram
    DEPARTMENT ||--o{ STUDENT : includes
    DEPARTMENT ||--o{ TEACHER : includes
    STUDENT ||--o{ ENROLLMENT : retains
    SECTION ||--o{ ENROLLMENT : contains
    ACADEMIC_TERM ||--o{ ENROLLMENT : scopes
    TEACHER ||--o{ ASSIGNMENT : receives
    SUBJECT ||--o{ ASSIGNMENT : defines
    SECTION ||--o{ ASSIGNMENT : scopes
    SECTION ||--o{ ATTENDANCE_SESSION : schedules
    ATTENDANCE_SESSION ||--o{ ATTENDANCE_RECORD : contains
    STUDENT ||--o{ ATTENDANCE_RECORD : receives
    EXAM ||--o{ RESULT : produces
    STUDENT ||--o{ RESULT : receives
    STUDENT ||--o{ INVOICE : receives
    INVOICE ||--o{ PAYMENT : receives
    PAYMENT ||--o{ PAYMENT_REVERSAL : may_have
```

This is a conceptual ER diagram. Consult the actual Prisma schema and database design documentation for exact model names, cardinalities, constraints, and field definitions.

</details>

### Data-integrity principles

- Preserve enrollment history when students are promoted.
- Reject duplicate attendance sessions and overlapping timetables.
- Distinguish missing/absent marks from a recorded score of zero.
- Use fixed-precision monetary amounts and atomic payment operations.
- Preserve financial history with reversal records instead of destructive edits.

<a name="technology-stack"></a>

## 🧰 Technology Stack

| Layer | Technologies |
| :--- | :--- |
| Frontend | Next.js 15.5 (App Router), React 19, TypeScript strict, Tailwind CSS v4 |
| UI and motion | Radix UI, Lucide Icons, Motion, next-themes, Sonner, cmdk |
| State and data | TanStack Query v5, TanStack Table v8, Zustand v5 |
| Forms and validation | React Hook Form, Zod |
| Visualization | Recharts |
| Backend | Node.js 22 LTS target, Express 5, TypeScript strict |
| Database | PostgreSQL 16+, Prisma ORM 6.19.3 |
| Security | Argon2id, Helmet, express-rate-limit |
| Financial calculations | PostgreSQL Decimal, decimal.js |
| API, files and logging | Swagger/OpenAPI, Multer, PDFKit, Pino |
| Testing | Vitest, Supertest, Playwright |
| Code quality | ESLint, Prettier, TypeScript |
| DevOps | Docker, Docker Compose, GitHub Actions |

<a name="security-and-privacy"></a>

## 🔐 Security and Privacy

| Security control | Purpose |
| :--- | :--- |
| Argon2id password hashing | Secure password verification |
| Server-side session storage | SHA-256-hashed session tokens and HttpOnly cookies |
| Per-session CSRF protection | X-CSRF-Token checks for protected state-changing operations |
| RBAC and record-level authorization | Restricts staff and students to permitted operations and records |
| Helmet and CORS allowlist | Reduces HTTP header risks and limits cross-origin access |
| Login rate limiting and account lockout | Mitigates repeated password-guessing attempts |
| Audit logging | Records relevant administrative and sensitive events |
| Authorized file access | Keeps uploaded documents out of public static directories |
| CSV formula neutralization | Helps protect exported data from spreadsheet formula injection |
| Atomic, idempotent payment operations | Helps prevent partial writes and duplicate payments |

> [!IMPORTANT]
> Never commit real secrets, database passwords, session secrets, student documents, private institutional data, or production database dumps. Use environment variables and restrict access to production data.
>
> Security features are not a substitute for production deployment hardening, access reviews, and independent security testing.

<a name="repository-structure"></a>

## 📁 Repository Structure

```text
CODESOFT_TASKSNO_1/
├── apps/
│   ├── web/                 # Next.js frontend
│   └── api/                 # Express backend and Prisma
├── packages/
│   └── shared/              # Zod schemas, RBAC, enums and calculators
├── tests/
│   ├── integration/         # Supertest + PostgreSQL tests
│   └── e2e/                 # Playwright end-to-end tests
├── docs/                    # Design, API, test, user and screenshot docs
├── .github/
│   └── workflows/           # CI configuration
├── docker-compose.yml       # Database, API and web containers
├── .env.example             # Environment template (no real secrets)
└── README.md
```

<a name="quick-start"></a>

## 🚀 Quick Start

### Prerequisites

- Git
- Node.js 20+ and npm 10+ (Node.js 22 LTS recommended for the project)
- PostgreSQL 16+ for local development, or Docker with Docker Compose

### 1. Clone the project

```bash
git clone https://github.com/DineshDhasara/CODESOFT_TASKSNO_1.git
cd CODESOFT_TASKSNO_1
```

### 2. Choose a setup method

<details open>
<summary><b>Option A — Docker Compose (recommended for reproducible setup)</b></summary>

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux**

```bash
cp .env.example .env
```

Edit the root `.env` file before starting containers. Set strong local values for `POSTGRES_PASSWORD` and `SESSION_SECRET`, and keep related database connection settings consistent.

```bash
docker compose up --build -d
docker compose exec api sh -c "cd apps/api && npx prisma migrate deploy && npm run db:seed"
```

The seed step is intended for a local/demo database only. Wait for PostgreSQL to become healthy before running migrations.

Useful Docker commands:

```bash
docker compose ps
docker compose logs -f
docker compose down
```

</details>

<details>
<summary><b>Option B — Local development (without Docker for the application)</b></summary>

Install dependencies from the repository root:

```bash
npm install
```

Create the API environment file.

**Windows PowerShell**

```powershell
Copy-Item .env.example apps/api/.env
```

**macOS / Linux**

```bash
cp .env.example apps/api/.env
```

Start your PostgreSQL instance and adjust `DATABASE_URL` in the API environment file. Ensure the database and credentials exist.

Run the following commands one by one:

```bash
npm run build -w @dhasara/shared
cd apps/api
npx prisma generate
npx prisma migrate dev
npm run db:seed
cd ../..
npm run dev
```

The seed command is for a development database only.

</details>

### 3. Open the application

| Service | Local address |
| :--- | :--- |
| Frontend | [http://localhost:3000](http://localhost:3000) |
| REST API base | [http://localhost:4000/api/v1](http://localhost:4000/api/v1) |
| Swagger UI | [http://localhost:4000/api/docs](http://localhost:4000/api/docs) |
| Proxied Swagger UI | [http://localhost:3000/api/docs](http://localhost:3000/api/docs) |

> [!TIP]
> The API base URL is a prefix, not necessarily a standalone endpoint. Open Swagger UI to explore the actual HTTP routes.

<a name="environment-configuration"></a>

## ⚙️ Environment Configuration

Use the version-controlled [environment template](./.env.example) as the source of truth for exact variable names, required values, ports, and provider settings.

| Known variable | Purpose |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string used by Prisma |
| `POSTGRES_PASSWORD` | Database container password where Docker Compose is used |
| `SESSION_SECRET` | Strong secret required by the application's session configuration |
| `NODE_ENV` | Development, test, or production environment |
| `ENABLE_DEMO_ACCOUNTS` | Controls development demo accounts / quick-fill availability |

For local development, populate the appropriate values in the copied environment file. For a hosted deployment, set real secrets through the hosting provider rather than committing them.

<a name="demo-accounts"></a>

## 🔑 Demo Accounts

The seed script creates the following **local development accounts**. Do not use them in production.

| Role | Email | Local demo password |
| :--- | :--- | :--- |
| Administrator | `admin@dhasara.example` | `Admin@Demo2027!` |
| Teacher | `teacher@dhasara.example` | `Teacher@Demo2027!` |
| Student | `student@dhasara.example` | `Student@Demo2027!` |

<details>
<summary><b>What's included in the seed dataset?</b></summary>

120 students, 12 teachers, 4 departments, 6 class sections, 12 subjects, 2 academic terms, 95 working days of historical attendance, published and draft results, paid/partial/overdue invoices, payments, conflict-free timetables, announcements, notifications, and audit logs.

The seed script is designed to be idempotent and repeatable in a development environment.

</details>

> [!CAUTION]
> Demo accounts and quick-fill selectors are intended to be disabled in production. Use `NODE_ENV=production` and `ENABLE_DEMO_ACCOUNTS=false`, and verify that no seeded demo users can authenticate against the production database. Do not run the demo seed against production.

<a name="api-and-documentation"></a>

## 🌍 API and Documentation

The frontend communicates with a versioned REST API under `/api/v1`.

- **Format:** JSON for API requests and responses; CSV/PDF/file responses where applicable.
- **Authentication:** server-side sessions and HttpOnly cookies.
- **Authorization:** role and record-level checks.
- **Request protection:** per-session `X-CSRF-Token` validation where required.
- **Scheduling conflict:** HTTP 409 with `TIMETABLE_CONFLICT`.
- **Interactive reference:** Swagger/OpenAPI at `/api/docs`.

For exact route names, parameters, request examples, response schemas, and error codes, open the running Swagger UI. This README intentionally does not invent endpoint paths.

<a name="documentation"></a>

## 📚 Documentation

Browse the [docs directory](./docs/) for supporting materials:

| Document | What it covers |
| :--- | :--- |
| System Design | Architectural boundaries and application flows |
| Database Design & ER Diagram | Relational models, data integrity, schemas and relationships |
| API Documentation | REST contract, authorization and API usage |
| Test & Verification Report | Test scenarios, checks and results |
| User Guide | Role-based application workflows and instructions |
| Screenshots | Visual reference for desktop and mobile experiences |

<a name="testing-and-code-quality"></a>

## 🧪 Testing and Code Quality

Run the commands from the repository root.

| Command | Purpose |
| :--- | :--- |
| `npm run typecheck` | Strict TypeScript checks across workspaces |
| `npm run test:unit` | Vitest shared domain-calculation unit tests |
| `npm run test:integration` | Supertest API and PostgreSQL integration tests |
| `npm run test:e2e` | Playwright browser end-to-end tests |
| `npm run build` | Build shared package, API and web for production |

```bash
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:e2e
npm run build
```

Integration tests require a dedicated PostgreSQL test database. E2E tests require the application to be running and Playwright browsers to be available. Do not run destructive tests against a real institution database.

GitHub Actions configuration is kept in [`.github/workflows/`](./.github/workflows/). Check the repository's [Actions tab](https://github.com/DineshDhasara/CODESOFT_TASKSNO_1/actions) for actual workflow status and review the test report for verified results.

<a name="production-deployment"></a>

## 🚢 Production Deployment

DHASARA is a full-stack application that requires a running Next.js frontend, Express API, and persistent PostgreSQL database. Uploading the repository to GitHub stores source code; it does not itself deploy the application.

Before a live deployment:

- [ ] Provision a supported Node.js environment for frontend and API.
- [ ] Provision a persistent PostgreSQL database and configure backups.
- [ ] Set strong, unique environment secrets and production database credentials.
- [ ] Configure production frontend/API URLs, HTTPS, secure cookie behavior, and CORS allowlist.
- [ ] Disable demo accounts and ensure demo seed users cannot log in.
- [ ] Apply production schema migrations with `npx prisma migrate deploy` from the API workspace.
- [ ] Configure durable, private storage for authorized uploaded documents.
- [ ] Configure monitoring, structured logs, retention, and recovery procedures.
- [ ] Implement and verify transactional email delivery if password reset is required.
- [ ] Execute the test suite and perform deployment-specific security and accessibility checks.

GitHub Pages alone is not a suitable runtime for this server-backed application. A deployed service URL can be added to the About section and to this README after hosting has been configured and verified.

<a name="troubleshooting"></a>

## 🛠️ Troubleshooting

<details>
<summary><b>Database connection or migration failed</b></summary>

Confirm PostgreSQL is running, the target database exists, credentials match, and the database port is reachable. Check the database URL and use `docker compose logs` when using containers. Avoid resetting databases containing important data.

</details>

<details>
<summary><b>Port 3000 or 4000 is already in use</b></summary>

Stop the conflicting application or update the configured service ports and related frontend/API settings consistently.

</details>

<details>
<summary><b>Demo login does not work</b></summary>

Confirm the development seed completed, the API is running, the frontend is pointing to the correct API, and demo accounts are enabled only for local development. Do not enable demo accounts in production.

</details>

<details>
<summary><b>Authentication or CSRF error</b></summary>

Check frontend/API origins, cookie settings, and the expected CSRF token flow. Do not disable security protections merely to bypass the error.

</details>

<details>
<summary><b>Dependencies or shared package are missing</b></summary>

Run `npm install` and `npm run build -w @dhasara/shared` at the repository root, then restart the development services.

</details>

<a name="limitations-and-roadmap"></a>

## 🧭 Limitations and Roadmap

| Area | Current implementation | Potential enhancement |
| :--- | :--- | :--- |
| Password reset | Persisted reset tokens and neutral responses | SMTP / transactional email delivery |
| Online payments | Database-backed manual payment entries | Razorpay or Stripe sandbox integration behind environment flags |
| Institution scope | Single-institution relational design | Explicit institutionId scoping and multi-tenant isolation |
| Academic support | Transparent rule-based indicators | Further configurable reporting and policy controls |

Future enhancements are proposals, not existing production capabilities. Online payments, email delivery, and multi-tenant isolation require implementation and verification before use.

<a name="contributing"></a>

## 🤝 Contributing

Suggestions, bug reports, and improvements are welcome through the [Issues](https://github.com/DineshDhasara/CODESOFT_TASKSNO_1/issues) page, subject to repository access.

For an authorized contribution:

1. Create a feature branch.
2. Keep changes focused, typed, and validated.
3. Run the appropriate type checks, tests, and build.
4. Commit the changes and submit a pull request describing the issue and verification.

Never include actual credentials, personal student information, or private document attachments in issue reports or commits.

<a name="author"></a>

## 👨‍💻 Author

<div align="center">

**Dinesh Dhasara**

Developer · Full-Stack Student Management System

[![GitHub](https://img.shields.io/badge/GitHub-DineshDhasara-181717?style=for-the-badge&logo=github)](https://github.com/DineshDhasara)

If you find this project useful, consider giving the repository a star.

**DHASARA — Education. Simplified.**

</div>

---

<sub>Repository licensing: consult the repository owner and any included LICENSE file for applicable usage rights. No license is implied by this README.</sub>
