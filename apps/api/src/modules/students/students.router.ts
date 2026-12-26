import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import { Role, EnrollmentStatus, Prisma } from "@prisma/client";
import {
  createStudentSchema,
  updateStudentSchema,
  studentSelfUpdateSchema,
  promoteStudentsSchema,
  calculateAttendanceStats,
  tallyAttendanceStatuses,
  buildCsv,
} from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { hashPassword, generateOpaqueToken } from "../../lib/crypto";
import { AppError, paginateParams, paginatedResponse, parseDateOnly, formatDateISO } from "../../lib/errors";
import { recordAudit } from "../../lib/audit";
import { streamStudentIdCardPdf } from "../../lib/pdf";
import { requireAuth, requireRoles, getTeacherAssignedSectionIds } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { documentUpload, csvMemoryUpload, uploadRoot } from "../../middleware/upload";

export const studentsRouter = Router();
studentsRouter.use(requireAuth);

async function canAccessStudent(req: import("express").Request, studentId: string): Promise<boolean> {
  if (req.auth!.role === "ADMIN") return true;
  if (req.auth!.role === "STUDENT") return req.auth!.studentId === studentId;
  if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
    const sectionIds = await getTeacherAssignedSectionIds(req.auth!.teacherId);
    const st = await prisma.student.findUnique({ where: { id: studentId }, select: { sectionId: true } });
    return Boolean(st && sectionIds.includes(st.sectionId));
  }
  return false;
}

// List students (Admin: all, Teacher: assigned sections only, Student: forbidden)
studentsRouter.get("/", async (req, res, next) => {
  try {
    if (req.auth!.role === "STUDENT") {
      return next(AppError.forbidden("Students can only view their own profile."));
    }
    const { page, pageSize, skip, take } = paginateParams(
      Number(req.query.page),
      Number(req.query.pageSize),
    );
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const departmentId = typeof req.query.departmentId === "string" ? req.query.departmentId : undefined;
    const classId = typeof req.query.classId === "string" ? req.query.classId : undefined;
    const sectionId = typeof req.query.sectionId === "string" ? req.query.sectionId : undefined;
    const status = typeof req.query.status === "string" && req.query.status !== "ALL"
      ? (req.query.status as EnrollmentStatus)
      : undefined;
    const includeArchived = req.query.includeArchived === "true" && req.auth!.role === "ADMIN";

    const where: Prisma.StudentWhereInput = {};
    if (!includeArchived && status !== "ARCHIVED") {
      where.archivedAt = null;
    }
    if (departmentId) where.departmentId = departmentId;
    if (classId) where.classId = classId;
    if (sectionId) where.sectionId = sectionId;
    if (status) where.status = status;

    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      const assignedIds = await getTeacherAssignedSectionIds(req.auth!.teacherId);
      if (sectionId && !assignedIds.includes(sectionId)) {
        return res.json(paginatedResponse([], 0, page, pageSize));
      }
      where.sectionId = sectionId ? sectionId : { in: assignedIds };
    }

    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: "insensitive" } },
        { admissionNumber: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { rollNumber: { contains: search, mode: "insensitive" } },
      ];
    }

    const sortBy = typeof req.query.sortBy === "string" ? req.query.sortBy : "fullName";
    const sortOrder: Prisma.SortOrder = req.query.sortOrder === "desc" ? "desc" : "asc";
    const orderBy: Prisma.StudentOrderByWithRelationInput =
      sortBy === "admissionNumber"
        ? { admissionNumber: sortOrder }
        : sortBy === "admissionDate"
          ? { admissionDate: sortOrder }
          : sortBy === "status"
            ? { status: sortOrder }
            : { fullName: sortOrder };

    const [items, total] = await Promise.all([
      prisma.student.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          department: { select: { id: true, name: true, code: true } },
          class: { select: { id: true, name: true, code: true } },
          section: { select: { id: true, name: true } },
          guardians: { where: { isPrimary: true }, take: 1 },
        },
      }),
      prisma.student.count({ where }),
    ]);

    res.json(paginatedResponse(items, total, page, pageSize));
  } catch (err) {
    next(err);
  }
});

// Export CSV
studentsRouter.get("/export", requireRoles("ADMIN", "TEACHER"), async (req, res, next) => {
  try {
    const where: Prisma.StudentWhereInput = { archivedAt: null };
    if (req.auth!.role === "TEACHER" && req.auth!.teacherId) {
      const assignedIds = await getTeacherAssignedSectionIds(req.auth!.teacherId);
      where.sectionId = { in: assignedIds };
    }
    if (typeof req.query.departmentId === "string" && req.query.departmentId) {
      where.departmentId = req.query.departmentId;
    }
    if (typeof req.query.sectionId === "string" && req.query.sectionId) {
      where.sectionId = req.query.sectionId;
    }

    const items = await prisma.student.findMany({
      where,
      include: {
        department: { select: { code: true } },
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
      orderBy: { admissionNumber: "asc" },
      take: 5000,
    });

    const csv = buildCsv(
      ["Admission No", "Full Name", "Email", "Phone", "Department", "Class", "Section", "Roll No", "Status", "Admission Date"],
      items.map((s) => [
        s.admissionNumber,
        s.fullName,
        s.email,
        s.phone ?? "",
        s.department.code,
        s.class.name,
        s.section.name,
        s.rollNumber ?? "",
        s.status,
        formatDateISO(s.admissionDate) ?? "",
      ]),
    );

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="dhasara-students.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

// Student self-profile update (restricted to allowed contact fields)
studentsRouter.patch("/me", requireRoles("STUDENT"), validateBody(studentSelfUpdateSchema), async (req, res, next) => {
  try {
    if (!req.auth!.studentId) return next(AppError.notFound("Student profile not found"));
    const updated = await prisma.student.update({
      where: { id: req.auth!.studentId },
      data: {
        phone: req.body.phone,
        address: req.body.address,
        emergencyContact: req.body.emergencyContact,
      },
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// Get full student profile (tabbed)
studentsRouter.get("/:id", async (req, res, next) => {
  try {
    const id = req.params.id === "me" ? req.auth!.studentId ?? "" : req.params.id;
    if (!id || !(await canAccessStudent(req, id))) {
      return next(AppError.forbidden("You do not have access to this student record."));
    }

    const [student, settings] = await Promise.all([
      prisma.student.findUnique({
        where: { id },
        include: {
          department: true,
          class: true,
          section: true,
          guardians: true,
          enrollments: {
            include: {
              academicYear: true,
              class: true,
              section: true,
            },
            orderBy: { enrolledAt: "desc" },
          },
          documents: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              title: true,
              category: true,
              originalName: true,
              mimeType: true,
              sizeBytes: true,
              createdAt: true,
            },
          },
          attendanceRecords: {
            include: {
              session: {
                include: { subject: { select: { id: true, code: true, name: true } } },
              },
            },
            orderBy: { session: { sessionDate: "desc" } },
          },
          examResults: {
            where: req.auth!.role === "STUDENT" ? { status: "PUBLISHED" } : {},
            include: {
              examSubject: {
                include: {
                  exam: { select: { id: true, name: true, type: true, status: true } },
                  subject: { select: { id: true, code: true, name: true } },
                },
              },
            },
            orderBy: { examSubject: { examDate: "desc" } },
          },
          invoices:
            req.auth!.role === "TEACHER"
              ? false
              : {
                  include: {
                    items: true,
                    allocations: { include: { payment: true } },
                  },
                  orderBy: { issuedAt: "desc" },
                },
        },
      }),
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
    ]);

    if (!student) return next(AppError.notFound("Student not found"));

    const attCounts = tallyAttendanceStatuses(student.attendanceRecords.map((r) => r.status));
    const attendanceSummary = calculateAttendanceStats(attCounts, {
      lateWeight: Number(settings?.lateAttendanceWeight ?? 1),
      excludeExcused: settings?.excludeExcusedAttendance ?? true,
      lowThresholdPercent: Number(settings?.lowAttendanceThreshold ?? 75),
    });

    // Subject-wise attendance breakdown
    const bySubject = new Map<string, { code: string; name: string; statuses: typeof student.attendanceRecords[number]["status"][] }>();
    for (const r of student.attendanceRecords) {
      const sub = r.session.subject;
      if (!bySubject.has(sub.id)) bySubject.set(sub.id, { code: sub.code, name: sub.name, statuses: [] });
      bySubject.get(sub.id)!.statuses.push(r.status);
    }
    const subjectAttendance = Array.from(bySubject.values()).map((entry) => ({
      code: entry.code,
      name: entry.name,
      ...calculateAttendanceStats(tallyAttendanceStatuses(entry.statuses), {
        lateWeight: Number(settings?.lateAttendanceWeight ?? 1),
        excludeExcused: settings?.excludeExcusedAttendance ?? true,
        lowThresholdPercent: Number(settings?.lowAttendanceThreshold ?? 75),
      }),
    }));

    res.json({
      data: {
        ...student,
        attendanceSummary,
        subjectAttendance,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Create student (Admin only)
studentsRouter.post("/", requireRoles("ADMIN"), validateBody(createStudentSchema), async (req, res, next) => {
  try {
    const body = req.body;
    const section = await prisma.section.findUnique({
      where: { id: body.sectionId },
      include: { class: true },
    });
    if (!section || section.classId !== body.classId || section.class.departmentId !== body.departmentId) {
      return next(AppError.badRequest("Department, class, and section selection is inconsistent."));
    }

    const tempPassword = body.password || `Edu@${generateOpaqueToken(8)}`;
    const passwordHash = await hashPassword(tempPassword);
    const username = (body.username || body.admissionNumber.toLowerCase().replace(/[^a-z0-9]/g, "")).toLowerCase();

    const student = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: body.email.toLowerCase(),
          username,
          fullName: body.fullName,
          passwordHash,
          role: Role.STUDENT,
          isActive: body.status === "ACTIVE",
          mustChangePassword: !body.password,
          notificationPreference: { create: {} },
        },
      });

      const created = await tx.student.create({
        data: {
          userId: user.id,
          admissionNumber: body.admissionNumber,
          fullName: body.fullName,
          email: body.email.toLowerCase(),
          phone: body.phone ?? null,
          dateOfBirth: body.dateOfBirth ? parseDateOnly(body.dateOfBirth) : null,
          gender: body.gender,
          bloodGroup: body.bloodGroup ?? null,
          address: body.address ?? null,
          emergencyContact: body.emergencyContact ?? null,
          admissionDate: parseDateOnly(body.admissionDate),
          rollNumber: body.rollNumber ?? null,
          status: body.status,
          departmentId: body.departmentId,
          classId: body.classId,
          sectionId: body.sectionId,
          guardians: body.guardian
            ? {
                create: {
                  fullName: body.guardian.fullName,
                  relationship: body.guardian.relationship,
                  phone: body.guardian.phone,
                  email: body.guardian.email || null,
                  occupation: body.guardian.occupation ?? null,
                  isPrimary: true,
                },
              }
            : undefined,
          enrollments: {
            create: {
              academicYearId: body.academicYearId,
              classId: body.classId,
              sectionId: body.sectionId,
              rollNumber: body.rollNumber ?? null,
              status: body.status,
            },
          },
        },
        include: {
          department: { select: { id: true, name: true, code: true } },
          class: { select: { id: true, name: true, code: true } },
          section: { select: { id: true, name: true } },
          guardians: true,
        },
      });

      return created;
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "STUDENT_CREATED",
      entityType: "Student",
      entityId: student.id,
      summary: `Enrolled student ${student.fullName} (${student.admissionNumber})`,
      ipAddress: req.ip,
    });

    res.status(201).json({ data: student });
  } catch (err) {
    next(err);
  }
});

// Update student (Admin only)
studentsRouter.patch("/:id", requireRoles("ADMIN"), validateBody(updateStudentSchema), async (req, res, next) => {
  try {
    const body = req.body;
    const existing = await prisma.student.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return next(AppError.notFound("Student not found"));

    const deptId = body.departmentId ?? existing.departmentId;
    const clsId = body.classId ?? existing.classId;
    const secId = body.sectionId ?? existing.sectionId;
    if (body.departmentId || body.classId || body.sectionId) {
      const section = await prisma.section.findUnique({ where: { id: secId }, include: { class: true } });
      if (!section || section.classId !== clsId || section.class.departmentId !== deptId) {
        return next(AppError.badRequest("Department, class, and section selection is inconsistent."));
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (body.fullName || body.email) {
        await tx.user.update({
          where: { id: existing.userId },
          data: {
            ...(body.fullName ? { fullName: body.fullName } : {}),
            ...(body.email ? { email: body.email.toLowerCase() } : {}),
          },
        });
      }

      const st = await tx.student.update({
        where: { id: String(req.params.id) },
        data: {
          ...(body.fullName ? { fullName: body.fullName } : {}),
          ...(body.email ? { email: body.email.toLowerCase() } : {}),
          ...(body.phone !== undefined ? { phone: body.phone } : {}),
          ...(body.dateOfBirth !== undefined ? { dateOfBirth: body.dateOfBirth ? parseDateOnly(body.dateOfBirth) : null } : {}),
          ...(body.gender ? { gender: body.gender } : {}),
          ...(body.bloodGroup !== undefined ? { bloodGroup: body.bloodGroup } : {}),
          ...(body.address !== undefined ? { address: body.address } : {}),
          ...(body.emergencyContact !== undefined ? { emergencyContact: body.emergencyContact } : {}),
          ...(body.admissionDate ? { admissionDate: parseDateOnly(body.admissionDate) } : {}),
          ...(body.rollNumber !== undefined ? { rollNumber: body.rollNumber } : {}),
          ...(body.status ? { status: body.status } : {}),
          departmentId: deptId,
          classId: clsId,
          sectionId: secId,
        },
        include: {
          department: { select: { id: true, name: true, code: true } },
          class: { select: { id: true, name: true, code: true } },
          section: { select: { id: true, name: true } },
        },
      });
      return st;
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "STUDENT_UPDATED",
      entityType: "Student",
      entityId: updated.id,
      summary: `Updated student profile ${updated.fullName} (${updated.admissionNumber})`,
      ipAddress: req.ip,
    });

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// Archive student (soft delete — preserves academic & financial history)
studentsRouter.post("/:id/archive", requireRoles("ADMIN"), async (req, res, next) => {
  try {
    const existing = await prisma.student.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return next(AppError.notFound("Student not found"));

    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: existing.userId }, data: { isActive: false, archivedAt: new Date() } });
      await tx.session.updateMany({ where: { userId: existing.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      return tx.student.update({
        where: { id: String(req.params.id) },
        data: { status: EnrollmentStatus.ARCHIVED, archivedAt: new Date() },
      });
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "STUDENT_ARCHIVED",
      entityType: "Student",
      entityId: updated.id,
      summary: `Archived student ${updated.fullName} (${updated.admissionNumber})`,
      ipAddress: req.ip,
    });

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// Restore archived student
studentsRouter.post("/:id/restore", requireRoles("ADMIN"), async (req, res, next) => {
  try {
    const existing = await prisma.student.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return next(AppError.notFound("Student not found"));

    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: existing.userId }, data: { isActive: true, archivedAt: null } });
      return tx.student.update({
        where: { id: String(req.params.id) },
        data: { status: EnrollmentStatus.ACTIVE, archivedAt: null },
      });
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// Promote students to next academic year/class/section
studentsRouter.post("/promote", requireRoles("ADMIN"), validateBody(promoteStudentsSchema), async (req, res, next) => {
  try {
    const { studentIds, targetAcademicYearId, targetClassId, targetSectionId } = req.body;
    const section = await prisma.section.findUnique({
      where: { id: targetSectionId },
      include: { class: true },
    });
    if (!section || section.classId !== targetClassId) {
      return next(AppError.badRequest("Invalid target class/section combination."));
    }

    const result = await prisma.$transaction(async (tx) => {
      let promoted = 0;
      for (const sid of studentIds) {
        const st = await tx.student.findUnique({ where: { id: sid } });
        if (!st || st.archivedAt) continue;
        await tx.enrollment.updateMany({
          where: { studentId: sid, endedAt: null },
          data: { endedAt: new Date(), status: EnrollmentStatus.GRADUATED },
        });
        await tx.enrollment.upsert({
          where: { studentId_academicYearId: { studentId: sid, academicYearId: targetAcademicYearId } },
          update: { classId: targetClassId, sectionId: targetSectionId, status: EnrollmentStatus.ACTIVE, endedAt: null },
          create: {
            studentId: sid,
            academicYearId: targetAcademicYearId,
            classId: targetClassId,
            sectionId: targetSectionId,
            status: EnrollmentStatus.ACTIVE,
          },
        });
        await tx.student.update({
          where: { id: sid },
          data: {
            departmentId: section.class.departmentId,
            classId: targetClassId,
            sectionId: targetSectionId,
            status: EnrollmentStatus.ACTIVE,
          },
        });
        promoted += 1;
      }
      return promoted;
    });

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "STUDENTS_PROMOTED",
      entityType: "Enrollment",
      summary: `Promoted ${result} student(s) to ${section.class.code}-${section.name}`,
      ipAddress: req.ip,
    });

    res.json({ data: { promotedCount: result } });
  } catch (err) {
    next(err);
  }
});

// Printable Student ID Card PDF
studentsRouter.get("/:id/id-card", async (req, res, next) => {
  try {
    const id = req.params.id === "me" ? req.auth!.studentId ?? "" : req.params.id;
    if (!id || !(await canAccessStudent(req, id))) {
      return next(AppError.forbidden("Access denied."));
    }
    const [student, settings] = await Promise.all([
      prisma.student.findUnique({
        where: { id },
        include: { department: true, class: true, section: true },
      }),
      prisma.institutionSettings.findUnique({ where: { id: "default" } }),
    ]);
    if (!student) return next(AppError.notFound("Student not found"));

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="id-card-${student.admissionNumber}.pdf"`);
    const doc = streamStudentIdCardPdf({
      institutionName: settings?.institutionName ?? "DHASARA Academy",
      studentName: student.fullName,
      admissionNumber: student.admissionNumber,
      rollNumber: student.rollNumber,
      departmentName: student.department.name,
      className: `${student.class.name} - ${student.section.name}`,
      bloodGroup: student.bloodGroup,
      emergencyContact: student.emergencyContact,
      validThrough: "Jun 2027",
    });
    doc.pipe(res);
  } catch (err) {
    next(err);
  }
});

// Upload student document (Admin only)
studentsRouter.post("/:id/documents", requireRoles("ADMIN"), documentUpload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) return next(AppError.badRequest("Please select a file to upload."));
    const student = await prisma.student.findUnique({ where: { id: String(req.params.id) } });
    if (!student) return next(AppError.notFound("Student not found"));

    const title = typeof req.body.title === "string" && req.body.title.trim() ? req.body.title.trim() : req.file.originalname;
    const category = typeof req.body.category === "string" && req.body.category.trim() ? req.body.category.trim() : "GENERAL";

    const doc = await prisma.document.create({
      data: {
        studentId: student.id,
        title: title.slice(0, 120),
        category: category.slice(0, 40),
        originalName: req.file.originalname.slice(0, 180),
        storageKey: req.file.filename,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        uploadedById: req.auth!.id,
      },
    });
    res.status(201).json({ data: doc });
  } catch (err) {
    next(err);
  }
});

// Authorized document download
studentsRouter.get("/:id/documents/:docId/download", async (req, res, next) => {
  try {
    if (!(await canAccessStudent(req, req.params.id))) {
      return next(AppError.forbidden("Access denied."));
    }
    const doc = await prisma.document.findFirst({
      where: { id: req.params.docId, studentId: req.params.id },
    });
    if (!doc) return next(AppError.notFound("Document not found"));
    const safePath = path.resolve(uploadRoot, path.basename(doc.storageKey));
    if (!fs.existsSync(safePath)) return next(AppError.notFound("Stored file unavailable"));
    res.setHeader("Content-Type", doc.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${doc.originalName.replace(/[^a-zA-Z0-9._-]/g, "_")}"`);
    fs.createReadStream(safePath).pipe(res);
  } catch (err) {
    next(err);
  }
});

// Bulk CSV Import (Admin only)
studentsRouter.post("/import", requireRoles("ADMIN"), csvMemoryUpload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) return next(AppError.badRequest("CSV file is required."));
    const raw = req.file.buffer.toString("utf-8").replace(/^\uFEFF/, "");
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return next(AppError.badRequest("CSV must contain a header row and at least one data row."));

    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const idxOf = (name: string) => headers.indexOf(name);
    const requiredCols = ["admissionnumber", "fullname", "email", "departmentcode", "classcode", "sectionname"];
    for (const col of requiredCols) {
      if (idxOf(col) === -1) {
        return next(AppError.badRequest(`Missing required CSV column: ${col}`));
      }
    }

    const currentYear = await prisma.academicYear.findFirst({ where: { isCurrent: true } });
    if (!currentYear) return next(AppError.badRequest("No current academic year configured."));

    const depts = await prisma.department.findMany();
    const deptByCode = new Map(depts.map((d) => [d.code.toUpperCase(), d]));
    const classes = await prisma.class.findMany({ include: { sections: true } });
    const classByCode = new Map(classes.map((c) => [c.code.toUpperCase(), c]));

    const errors: Array<{ row: number; message: string }> = [];
    let imported = 0;

    for (let i = 1; i < Math.min(lines.length, 501); i++) {
      const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      const adm = (cols[idxOf("admissionnumber")] || "").toUpperCase();
      const fullName = cols[idxOf("fullname")] || "";
      const email = (cols[idxOf("email")] || "").toLowerCase();
      const deptCode = (cols[idxOf("departmentcode")] || "").toUpperCase();
      const classCode = (cols[idxOf("classcode")] || "").toUpperCase();
      const secName = (cols[idxOf("sectionname")] || "").toUpperCase();
      const phone = idxOf("phone") >= 0 ? cols[idxOf("phone")] : null;

      if (!adm || !fullName || !email.includes("@")) {
        errors.push({ row: i + 1, message: "Invalid admissionNumber, fullName, or email." });
        continue;
      }
      const dept = deptByCode.get(deptCode);
      const cls = classByCode.get(classCode);
      const sec = cls?.sections.find((s) => s.name.toUpperCase() === secName);
      if (!dept || !cls || !sec || cls.departmentId !== dept.id) {
        errors.push({ row: i + 1, message: `Invalid department/class/section: ${deptCode}/${classCode}/${secName}` });
        continue;
      }

      try {
        const exists = await prisma.student.findFirst({ where: { OR: [{ admissionNumber: adm }, { email }] } });
        if (exists) {
          errors.push({ row: i + 1, message: `Duplicate admission number or email (${adm})` });
          continue;
        }
        const passwordHash = await hashPassword(`Edu@${generateOpaqueToken(8)}`);
        await prisma.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: {
              email,
              username: adm.toLowerCase().replace(/[^a-z0-9]/g, ""),
              fullName,
              passwordHash,
              role: Role.STUDENT,
              isActive: true,
              mustChangePassword: true,
              notificationPreference: { create: {} },
            },
          });
          await tx.student.create({
            data: {
              userId: user.id,
              admissionNumber: adm,
              fullName,
              email,
              phone: phone || null,
              admissionDate: new Date(),
              departmentId: dept.id,
              classId: cls.id,
              sectionId: sec.id,
              enrollments: {
                create: {
                  academicYearId: currentYear.id,
                  classId: cls.id,
                  sectionId: sec.id,
                  status: EnrollmentStatus.ACTIVE,
                },
              },
            },
          });
        });
        imported += 1;
      } catch (err) {
        errors.push({ row: i + 1, message: err instanceof Error ? err.message : "Failed to import row" });
      }
    }

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: "STUDENTS_CSV_IMPORT",
      entityType: "Student",
      summary: `Imported ${imported} students via CSV (${errors.length} skipped)`,
      ipAddress: req.ip,
    });

    res.json({ data: { imported, failed: errors.length, errors: errors.slice(0, 50) } });
  } catch (err) {
    next(err);
  }
});
