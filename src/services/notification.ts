import { NotificationType } from "@prisma/client";
import db from "../db";
import { getIO } from "../libs/socket";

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
