import { NotificationType } from "@prisma/client";
import db from "../db";
import { getIO } from "../libs/socket";
import { sendPushToUser } from "../libs/webPush";
import { isBlockedBetween } from "./moderation";

interface ICreateNotificationPayload {
  type: NotificationType;
  recipientId: number;
  actorId: number;
  threadId?: number | null;
}

export const createNotification = async ({
  type,
  recipientId,
  actorId,
  threadId = null,
}: ICreateNotificationPayload) => {
  if (recipientId === actorId) {
    return null;
  }

  if (typeof db?.userBlock?.findFirst === "function") {
    const blocked = await isBlockedBetween(recipientId, actorId);
    if (blocked) {
      return null;
    }
  }

  const notification = await db.notification.create({
    data: {
      type,
      recipientId,
      actorId,
      threadId,
    },
    include: {
      actor: {
        select: {
          id: true,
          username: true,
          fullname: true,
          profile: {
            select: {
              avatar: true,
            },
          },
        },
      },
      thread: {
        select: {
          id: true,
          content: true,
        },
      },
    },
  });

  const io = getIO();
  if (io) {
    io.to(`user:${recipientId}`).emit("new_notification", notification);
  }

  const actorName = notification.actor?.fullname || notification.actor?.username || "Someone";
  const bodyByType: Record<NotificationType, string> = {
    LIKE: `${actorName} liked your thread`,
    REPLY: `${actorName} replied to your thread`,
    FOLLOW: `${actorName} started following you`,
    REPOST: `${actorName} reposted your thread`,
  };
  void sendPushToUser(recipientId, {
    title: "Circle",
    body: bodyByType[type],
    url: threadId ? `/detail/${threadId}` : "/notifications",
    tag: `notif-${type.toLowerCase()}-${notification.id}`,
  });

  return notification;
};

export const getNotifications = async (userId: number) => {
  const [notifications, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: {
        recipientId: userId,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 50,
      include: {
        actor: {
          select: {
            id: true,
            username: true,
            fullname: true,
            profile: {
              select: {
                avatar: true,
              },
            },
          },
        },
        thread: {
          select: {
            id: true,
            content: true,
          },
        },
      },
    }),
    db.notification.count({
      where: {
        recipientId: userId,
        isRead: false,
      },
    }),
  ]);

  return { notifications, unreadCount };
};

export const markAsRead = async (notificationId: number, userId: number) => {
  return await db.notification.updateMany({
    where: {
      id: notificationId,
      recipientId: userId,
    },
    data: {
      isRead: true,
    },
  });
};

export const markAllAsRead = async (userId: number) => {
  return await db.notification.updateMany({
    where: {
      recipientId: userId,
      isRead: false,
    },
    data: {
      isRead: true,
    },
  });
};
