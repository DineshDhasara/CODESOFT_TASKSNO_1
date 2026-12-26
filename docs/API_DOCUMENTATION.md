# DHASARA — API Documentation

Interactive Swagger / OpenAPI 3.0 UI is served live at:
- **`http://localhost:4000/api/docs`** (and proxied via `http://localhost:3000/api/docs`)
- Raw OpenAPI JSON spec: **`/api/v1/openapi.json`**

## Endpoint Groups (`/api/v1`)

| Group | Base Path | Highlights |
| --- | --- | --- |
| Health | `GET /health` | Service + PostgreSQL connectivity check |
| Auth | `/auth/*` | `GET /config`, `POST /login`, `GET /me`, `POST /logout`, `POST /forgot-password`, `POST /reset-password`, `POST /change-password` |
| Dashboard | `/dashboard/*` | `/admin`, `/teacher`, `/student` real-time DB metrics |
| Students | `/students/*` | CRUD, pagination, search, CSV import/export, promote, archive/restore, PDF ID card, authorized documents |
| Teachers | `/teachers/*` | Directory, profile/workload, CRUD, assignments, `/me/assignments` |
| Academics | `/departments`, `/academic-years`, `/terms`, `/classes`, `/sections`, `/subjects`, `/classrooms`, `/grade-scales` | Full structure management (also mounted under `/academics/*`) |
| Attendance | `/attendance/*` | `/sessions`, `/roster`, `/my-summary`, `/analytics?format=csv\|pdf` |
| Exams | `/exams/*` | Schedule CRUD, conflict checking, `PATCH /:id/status` (publishes results + notifies students) |
| Results | `/results/*` | `/sheet/:examSubjectId`, `POST /marks`, `/student/:id`, `/report-card/:examId/:studentId` (PDF) |
| Fees | `/fees/*`, `/invoices`, `/payments` | Structures, invoices (bulk generate + CSV), atomic idempotent payments, immutable reversals, PDF receipts |
| Timetable | `/timetable/*` | Weekly view + backend overlap conflict detection (`409 TIMETABLE_CONFLICT`) |
| Announcements | `/announcements/*` | Role/department/section targeted broadcasts + notification dispatch |
| Notifications | `/notifications/*` | List, unread count, mark read, mark all read, preferences |
| Reports | `/reports/*` | `/overview`, `/support-indicators?format=csv\|pdf` |
| Settings & Audit | `/settings`, `/users`, `/audit-logs` | Institutional configuration & audit trail |

## Standard Response Envelope

- **Success:** `{ "data": ..., "meta"?: { "page", "pageSize", "total", "totalPages" } }`
- **Error:** `{ "error": { "code": "...", "message": "...", "details"?: ... } }`

