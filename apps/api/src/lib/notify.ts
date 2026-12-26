import type { NotificationType } from "@prisma/client";
import { prisma } from "./prisma";
import { logger } from "./logger";

export async function createNotificationsForUsers(params: {
  userIds: string[];
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string;
}): Promise<void> {
  const uniqueIds = Array.from(new Set(params.userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  try {
    // Respect notification preferences where configured
    const prefs = await prisma.notificationPreference.findMany({
      where: { userId: { in: uniqueIds } },
    });
    const prefMap = new Map(prefs.map((p) => [p.userId, p]));

    const allowedIds = uniqueIds.filter((uid) => {
      const p = prefMap.get(uid);
      if (!p) return true;
      switch (params.type) {
        case "EXAM_SCHEDULE":
          return p.examSchedule;
        case "RESULT_PUBLISHED":
          return p.resultPublished;
        case "FEE_DUE":
          return p.feeDue;
        case "ANNOUNCEMENT":
          return p.announcements;
        case "TIMETABLE_UPDATE":
          return p.timetableUpdate;
        case "LOW_ATTENDANCE":
          return p.lowAttendance;
        default:
          return true;
      }
    });

    if (allowedIds.length === 0) return;

    await prisma.notification.createMany({
      data: allowedIds.map((userId) => ({
        userId,
        type: params.type,
        title: params.title,
        message: params.message,
        linkUrl: params.linkUrl ?? null,
      })),
    });
  } catch (err) {
    logger.error({ err, type: params.type }, "Failed to dispatch notifications");
  }
}

