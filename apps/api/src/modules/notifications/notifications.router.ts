import { Router } from "express";
import { notificationPreferencesSchema } from "@dhasara/shared";
import { prisma } from "../../lib/prisma";
import { requireAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get("/", async (req, res, next) => {
  try {
    const unreadOnly = req.query.unreadOnly === "true";
    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: {
          userId: req.auth!.id,
          ...(unreadOnly ? { isRead: false } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.notification.count({ where: { userId: req.auth!.id, isRead: false } }),
    ]);
    res.json({ data: { items, unreadCount } });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch("/:id/read", async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.auth!.id },
      data: { isRead: true, readAt: new Date() },
    });
    res.json({ data: { success: true } });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/mark-all-read", async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.auth!.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    res.json({ data: { success: true } });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get("/preferences", async (req, res, next) => {
  try {
    const pref = await prisma.notificationPreference.upsert({
      where: { userId: req.auth!.id },
      update: {},
      create: { userId: req.auth!.id },
    });
    res.json({ data: pref });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch("/preferences", validateBody(notificationPreferencesSchema), async (req, res, next) => {
  try {
    const pref = await prisma.notificationPreference.upsert({
      where: { userId: req.auth!.id },
      update: req.body,
      create: { userId: req.auth!.id, ...req.body },
    });
    res.json({ data: pref });
  } catch (err) {
    next(err);
  }
});

