# DHASARA — Test & Verification Report

**Environment:** Windows 11, Node.js `v22.20.0`, npm `10.9.3`, PostgreSQL `17.12` (local embedded instance in `.local/pgdata`), Chrome (Playwright)

## 1. Automated Unit Tests (`npm run test:unit`)

- **Tool:** Vitest `3.2.7`
- **File:** `packages/shared/src/calculators.test.ts`
- **Result:** **11 / 11 passed** (12ms)
  - Attendance calculation with late weight & excused exclusion
  - Half-credit late weight & low-attendance threshold detection
  - Zero effective sessions returning `null` (distinct from `0%`)
  - Exam grade computation distinguishing `Absent (AB)` from `0` marks
  - GPA disabled policy strictly returning `null`
  - Decimal-safe invoice balance arithmetic (`0.10 + 0.20 = 0.30`)
  - Overdue invoice status derivation
  - Teacher/classroom/section timetable overlap detection
  - RBAC permission matrix enforcement
  - CSV formula injection neutralization
  - Zod login schema validation

## 2. API Integration Tests (`npm run test:integration`)

- **Tool:** Vitest + Supertest against live PostgreSQL 17
- **File:** `tests/integration/api.test.ts`
- **Result:** **9 / 9 passed** (1.41s)
  - Unauthenticated access rejected (`401`)
  - Invalid login credentials rejected (`401`)
  - CSRF header enforcement on state-changing routes (`403 CSRF_INVALID`)
  - `STUDENT` blocked from admin dashboard, student directory, and another student's profile (`403`)
  - `DRAFT` exam results strictly hidden from `STUDENT`
  - `TEACHER` dashboard accessible; teacher blocked from fee invoices (`403`)
  - Backend timetable overlap conflict detection (`409 TIMETABLE_CONFLICT`)
  - Authorized PDF streaming for student ID cards and payment receipts (`application/pdf`)
  - Duplicate payment idempotency key prevention (`409`) and atomic reversal cleanup

## 3. Production Builds & Type Checks

- `@dhasara/shared`: `tsc` passed (0 errors)
- `@dhasara/api`: `tsc --noEmit` & `tsc` build passed (0 errors)
- `@dhasara/web`: `tsc --noEmit`, ESLint, and `next build` passed (36/36 routes compiled, 0 errors)
- Same-origin API proxy check: `GET http://localhost:3000/api/v1/health` returned `{"status":"ok","database":"connected"}`

## 4. Playwright E2E Verification (`npx playwright test`)

- **Browser:** Google Chrome (Desktop `1280×720` + Mobile `390×844`)
- **Result:** **3 / 3 passed** (11.6s) — **0 console errors**
  1. `Admin logs in, inspects real dashboard, searches students, views fees & reports` — **PASS** (6.0s)
  2. `Teacher logs in, opens attendance & marks entry, blocked from admin pages` — **PASS** (1.7s)
  3. `Student logs in, sees published results & fees, responsive mobile view works` — **PASS** (2.8s, zero horizontal overflow verified at `390px`)

## 5. Captured Screenshots

- `docs/screenshots/login-page.png`
- `docs/screenshots/admin-dashboard.png`
- `docs/screenshots/teacher-dashboard.png`
- `docs/screenshots/student-dashboard.png`
- `docs/screenshots/student-mobile.png`
