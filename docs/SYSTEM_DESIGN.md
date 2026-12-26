# DHASARA — System Design & Architecture

## 1. Overview

DHASARA is a centralized, single-institution (extensible multi-tenant ready) Education ERP platform built as a TypeScript monorepo using **npm workspaces**:

- **`apps/web`** — Next.js 15 App Router frontend (React 19, Tailwind CSS v4, Radix UI, TanStack Query & Table, Recharts, Motion, Zustand, RHF + Zod).
- **`apps/api`** — Express 5 REST API backend (Prisma ORM 6, PostgreSQL, Argon2id, HttpOnly server-side sessions, CSRF protection, Helmet, Pino structured logging, Decimal.js, PDFKit, Swagger/OpenAPI).
- **`packages/shared`** — Shared Zod schemas, RBAC permission matrix, enums, CSV injection sanitizer, and pure domain calculators.

## 2. Same-Origin API Proxy Pattern

The frontend communicates with `/api/v1/*` on the same origin. Next.js `rewrites` transparently proxy requests to `API_INTERNAL_URL` (`http://127.0.0.1:4000` locally, `http://api:4000` in Docker). This keeps `dhasara_session` cookies strictly first-party `HttpOnly` with `SameSite=Lax`.

## 3. Authentication & Security Flow

1. User submits email/username + password to `POST /api/v1/auth/login` (protected by rate limiting and account lockout after repeated failures).
2. Backend verifies password against Argon2id hash.
3. Server creates a `Session` row storing only the **SHA-256 hash** of a 32-byte random opaque token, plus a per-session CSRF token.
4. Cookie is issued `HttpOnly`, `SameSite=Lax`, `Secure` (in production).
5. Every state-changing authenticated request (`POST`, `PATCH`, `PUT`, `DELETE`) requires a matching `X-CSRF-Token` header and validates `Origin` against the CORS allowlist.
6. Every endpoint checks both role permissions and **record-level authorization** (teachers restricted to assigned sections/subjects; students restricted to their own records and **published** results only).

## 4. Domain Policies

- **Attendance Calculation:** `PRESENT = 1.0`, `LATE = lateAttendanceWeight` (default `1.0`, configurable), `EXCUSED` excluded from denominator when `excludeExcusedAttendance = true` (default), `ABSENT = 0.0`. Zero effective sessions yields `null` (not `0%`).
- **Grading & GPA:** Fully DB-configurable via `GradeScale` & `GradeBand`. Absent results are explicitly flagged (`isAbsent = true`, `grade = "AB"`, `percentage = null`) — never conflated with `0`. GPA points are returned **only** when `gpaEnabled` is active in both settings and the grade scale.
- **Financial Integrity:** All money columns are `Decimal(12, 2)` and arithmetic uses `decimal.js`. Payments run inside `prisma.$transaction` with a unique `idempotencyKey` and atomic invoice balance recomputation. Payments are **never deleted** — corrections create immutable `PaymentReversal` records.
- **Advisory Support Indicators:** Rule-based threshold flags comparing real attendance and average published marks against configurable thresholds, with explicit explanatory reasons. No ML/AI claims are made.

