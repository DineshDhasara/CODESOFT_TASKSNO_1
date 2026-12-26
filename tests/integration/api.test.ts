import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import "dotenv/config";
import { createApp } from "../../apps/api/src/app";

const app = createApp();

async function loginAs(identifier: string, password: string) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/login").send({ identifier, password });
  expect(res.status).toBe(200);
  const csrfToken = res.body.data.csrfToken as string;
  return { agent, csrfToken, user: res.body.data.user };
}

describe("DHASARA API Integration Tests", () => {
  beforeAll(async () => {
    const health = await request(app).get("/api/v1/health");
    expect(health.status).toBe(200);
    expect(health.body.database).toBe("connected");
  });

  it("rejects unauthenticated access to protected endpoints", async () => {
    const res = await request(app).get("/api/v1/students");
    expect(res.status).toBe(401);
  });

  it("rejects invalid login credentials with 401", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: "admin@dhasara.example", password: "WrongPassword!" });
    expect(res.status).toBe(401);
  });

  it("enforces CSRF token on state-changing authenticated requests", async () => {
    const { agent } = await loginAs("admin@dhasara.example", "Admin@Demo2027!");
    const res = await agent.post("/api/v1/departments").send({ name: "CSRF Test", code: "CSRF" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("CSRF_INVALID");
  });

  it("blocks STUDENT from admin dashboard, student directory, and other students' records", async () => {
    const admin = await loginAs("admin@dhasara.example", "Admin@Demo2027!");
    const listRes = await admin.agent.get("/api/v1/students?pageSize=5");
    expect(listRes.status).toBe(200);
    const otherStudent = listRes.body.data.find((s: { admissionNumber: string }) => s.admissionNumber !== "ADM-2026-0001");
    expect(otherStudent).toBeTruthy();

    const student = await loginAs("student@dhasara.example", "Student@Demo2027!");
    expect((await student.agent.get("/api/v1/dashboard/admin")).status).toBe(403);
    expect((await student.agent.get("/api/v1/students")).status).toBe(403);
    expect((await student.agent.get(`/api/v1/students/${otherStudent.id}`)).status).toBe(403);
    expect((await student.agent.get("/api/v1/fees/invoices?pageSize=5")).status).toBe(200);
  });

  it("hides DRAFT exam results from STUDENT", async () => {
    const student = await loginAs("student@dhasara.example", "Student@Demo2027!");
    const res = await student.agent.get("/api/v1/results/student/me");
    expect(res.status).toBe(200);
    for (const exam of res.body.data) {
      for (const row of exam.rows) {
        expect(row.status).toBe("PUBLISHED");
      }
    }
  });

  it("enforces record-level teacher access & returns real admin KPIs", async () => {
    const admin = await loginAs("admin@dhasara.example", "Admin@Demo2027!");
    const dash = await admin.agent.get("/api/v1/dashboard/admin");
    expect(dash.status).toBe(200);
    expect(dash.body.data.kpis.totalStudents).toBeGreaterThanOrEqual(120);
    expect(dash.body.data.kpis.totalTeachers).toBeGreaterThanOrEqual(12);

    const teacher = await loginAs("teacher@dhasara.example", "Teacher@Demo2027!");
    expect((await teacher.agent.get("/api/v1/dashboard/teacher")).status).toBe(200);
    expect((await teacher.agent.get("/api/v1/fees/invoices")).status).toBe(403);
  });

  it("detects timetable overlap conflicts in the backend", async () => {
    const admin = await loginAs("admin@dhasara.example", "Admin@Demo2027!");
    const existing = await admin.agent.get("/api/v1/timetable");
    expect(existing.status).toBe(200);
    const slot = existing.body.data[0];
    expect(slot).toBeTruthy();

    const conflictRes = await admin.agent
      .post("/api/v1/timetable")
      .set("X-CSRF-Token", admin.csrfToken)
      .send({
        academicTermId: slot.academicTermId,
        sectionId: slot.sectionId,
        subjectId: slot.subjectId,
        teacherId: slot.teacherId,
        classroomId: slot.classroomId,
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe("TIMETABLE_CONFLICT");
  });

  it("streams real PDF receipts and ID cards with authorization", async () => {
    const student = await loginAs("student@dhasara.example", "Student@Demo2027!");
    const idCard = await student.agent.get("/api/v1/students/me/id-card");
    expect(idCard.status).toBe(200);
    expect(idCard.headers["content-type"]).toContain("application/pdf");

    const invoices = await student.agent.get("/api/v1/fees/invoices");
    const payId = invoices.body.data[0]?.allocations?.[0]?.payment?.id;
    expect(payId).toBeTruthy();
    const receipt = await student.agent.get(`/api/v1/fees/payments/${payId}/receipt`);
    expect(receipt.status).toBe(200);
    expect(receipt.headers["content-type"]).toContain("application/pdf");
  });

  it("prevents duplicate payment submission via idempotencyKey", async () => {
    const admin = await loginAs("admin@dhasara.example", "Admin@Demo2027!");
    const invs = await admin.agent.get("/api/v1/fees/invoices?status=PARTIALLY_PAID&pageSize=1");
    const inv = invs.body.data[0];
    if (!inv) return;

    const key = `test-idem-${Date.now()}`;
    const first = await admin.agent
      .post("/api/v1/fees/payments")
      .set("X-CSRF-Token", admin.csrfToken)
      .send({ invoiceId: inv.id, amount: "1.00", method: "UPI", idempotencyKey: key });
    expect(first.status).toBe(201);

    const duplicate = await admin.agent
      .post("/api/v1/fees/payments")
      .set("X-CSRF-Token", admin.csrfToken)
      .send({ invoiceId: inv.id, amount: "1.00", method: "UPI", idempotencyKey: key });
    expect(duplicate.status).toBe(409);

    // Reverse the test payment so ledger stays clean!
    const rev = await admin.agent
      .post(`/api/v1/fees/payments/${first.body.data.payment.id}/reverse`)
      .set("X-CSRF-Token", admin.csrfToken)
      .send({ reason: "Automated integration test cleanup reversal" });
    expect(rev.status).toBe(200);
  });
});

