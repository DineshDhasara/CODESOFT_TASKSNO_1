import { Router } from "express";
import { announcementSchema } from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import { recordAudit } from "../../lib/audit";
import { createNotificationsForUsers } from "../../lib/notify";
import { requireAuth, requireRoles } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const announcementsRouter = Router();
announcementsRouter.use(requireAuth);

announcementsRouter.get("/", async (req, res, next) => {
  try {
    const statusFilter = typeof req.query.status === "string" && req.query.status !== "ALL" ? req.query.status : undefined;
    const where: import("@prisma/client").Prisma.AnnouncementWhereInput = { archivedAt: null };

    if (req.auth!.role === "ADMIN") {
      if (statusFilter) where.status = statusFilter as import("@prisma/client").AnnouncementStatus;
    } else if (req.auth!.role === "TEACHER") {
      const teacher = req.auth!.teacherId
        ? await prisma.teacher.findUnique({ where: { id: req.auth!.teacherId }, select: { departmentId: true } })
        : null;
      where.status = "PUBLISHED";
      where.OR = [
        { audience: "ALL" },
        { audience: "TEACHERS" },
        ...(teacher ? [{ audience: "DEPARTMENT" as const, departmentId: teacher.departmentId }] : []),
      ];
    } else {
      const student = req.auth!.studentId
        ? await prisma.student.findUnique({
            where: { id: req.auth!.studentId },
            select: { departmentId: true, sectionId: true },
          })
        : null;
      where.status = "PUBLISHED";
      where.OR = [
        { audience: "ALL" },
        { audience: "STUDENTS" },
        ...(student
          ? [
              { audience: "DEPARTMENT" as const, departmentId: student.departmentId },
              { audience: "CLASS_SECTION" as const, sectionId: student.sectionId },
            ]
          : []),
      ];
    }

    const items = await prisma.announcement.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      include: {
        author: { select: { id: true, fullName: true, role: true } },
        department: { select: { id: true, code: true, name: true } },
        section: { include: { class: { select: { code: true, name: true } } } },
      },
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

async function dispatchAnnouncementNotifications(ann: {
  id: string;
  title: string;
  audience: string;
  departmentId: string | null;
  sectionId: string | null;
}) {
  let userIds: string[] = [];
  if (ann.audience === "ALL") {
    const users = await prisma.user.findMany({ where: { isActive: true, archivedAt: null }, select: { id: true } });
    userIds = users.map((u) => u.id);
  } else if (ann.audience === "TEACHERS") {
    const users = await prisma.user.findMany({ where: { role: "TEACHER", isActive: true, archivedAt: null }, select: { id: true } });
    userIds = users.map((u) => u.id);
  } else if (ann.audience === "STUDENTS") {
    const users = await prisma.user.findMany({ where: { role: "STUDENT", isActive: true, archivedAt: null }, select: { id: true } });
    userIds = users.map((u) => u.id);
  } else if (ann.audience === "DEPARTMENT" && ann.departmentId) {
    const [sts, tcs] = await Promise.all([
      prisma.student.findMany({ where: { departmentId: ann.departmentId, archivedAt: null }, select: { userId: true } }),
      prisma.teacher.findMany({ where: { departmentId: ann.departmentId, archivedAt: null }, select: { userId: true } }),
    ]);
    userIds = [...sts.map((s) => s.userId), ...tcs.map((t) => t.userId)];
  } else if (ann.audience === "CLASS_SECTION" && ann.sectionId) {
    const sts = await prisma.student.findMany({ where: { sectionId: ann.sectionId, archivedAt: null }, select: { userId: true } });
    userIds = sts.map((s) => s.userId);
  }

  await createNotificationsForUsers({
    userIds,
    type: "ANNOUNCEMENT",
    title: ann.title,
    message: `New announcement published for ${ann.audience.replace(/_/g, " ")}.`,
    linkUrl: "/announcements",
  });
}

announcementsRouter.post("/", requireRoles("ADMIN"), validateBody(announcementSchema), async (req, res, next) => {
  try {
    const body = req.body;
    const isPublishing = body.status === "PUBLISHED";
    const created = await prisma.announcement.create({
      data: {
        title: body.title,
        content: body.content,
        audience: body.audience,
        departmentId: body.audience === "DEPARTMENT" ? body.departmentId || null : null,
        sectionId: body.audience === "CLASS_SECTION" ? body.sectionId || null : null,
        status: body.status,
        priority: body.priority,
        authorId: req.auth!.id,
        scheduledFor: body.scheduledFor ? new Date(body.scheduledFor) : null,
        publishedAt: isPublishing ? new Date() : null,
      },
      include: { author: { select: { id: true, fullName: true } } },
    });

    if (isPublishing) {
      await dispatchAnnouncementNotifications(created);
    }

    await recordAudit({
      actorId: req.auth!.id,
      actorRole: req.auth!.role,
      action: isPublishing ? "ANNOUNCEMENT_PUBLISHED" : "ANNOUNCEMENT_CREATED",
      entityType: "Announcement",
      entityId: created.id,
      summary: `${isPublishing ? "Published" : "Created"} announcement "${created.title}"`,
      ipAddress: req.ip,
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
});

announcementsRouter.patch("/:id", requireRoles("ADMIN"), validateBody(announcementSchema.partial()), async (req, res, next) => {
  try {
    const existing = await prisma.announcement.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) return next(AppError.notFound("Announcement not found"));

    const becomingPublished = req.body.status === "PUBLISHED" && existing.status !== "PUBLISHED";
    const updated = await prisma.announcement.update({
      where: { id: String(req.params.id) },
      data: {
        ...req.body,
        ...(req.body.scheduledFor ? { scheduledFor: new Date(req.body.scheduledFor) } : {}),
        ...(becomingPublished ? { publishedAt: new Date() } : {}),
      },
    });

    if (becomingPublished) {
      await dispatchAnnouncementNotifications(updated);
    }
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

announcementsRouter.post("/:id/archive", requireRoles("ADMIN"), async (req, res, next) => {
  try {
    const updated = await prisma.announcement.update({
      where: { id: String(req.params.id) },
      data: { status: "ARCHIVED", archivedAt: new Date() },
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});
