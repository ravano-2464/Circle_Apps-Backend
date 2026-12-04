import db from "../db";
import { isUserOnline } from "../libs/socket";
import { isBlockedBetween } from "./moderation";
import { validateCleanContent } from "./wordFilter";
import { sendPushToUser } from "../libs/webPush";

export const sendMessage = async (
  senderId: number,
  receiverId: number,
  content: string,
  mediaUrl?: string
) => {
  const trimmed = (content || "").trim();
  const cleanMediaUrl = mediaUrl?.trim() || null;
  if (!trimmed && !cleanMediaUrl) {
    throw new Error("Message content or media is required");
  }
  if (trimmed) {
    await validateCleanContent(trimmed);
  }
  if (senderId === receiverId) {
    throw new Error("Cannot send message to yourself");
  }

  const receiver = await db.user.findUnique({
    where: { id: receiverId },
    select: { id: true },
  });
  if (!receiver) {
    throw new Error("Recipient not found");
  }

  const blocked = await isBlockedBetween(senderId, receiverId);
  if (blocked) {
    throw new Error("Cannot send message to a blocked user");
  }

  const created = await db.message.create({
    data: {
      senderId,
      receiverId,
      content: trimmed,
      mediaUrl: cleanMediaUrl,
    },
    include: {
      sender: {
        select: {
          id: true,
          username: true,
          fullname: true,
          lastSeen: true,
          profile: { select: { avatar: true } },
        },
      },
      receiver: {
        select: {
          id: true,
          username: true,
          fullname: true,
          lastSeen: true,
          profile: { select: { avatar: true } },
        },
      },
    },
  });

  const senderName = created.sender?.fullname || created.sender?.username || "New message";
  void sendPushToUser(receiverId, {
    title: senderName,
    body: trimmed || "Sent a media attachment",
    url: `/messages/${senderId}`,
    tag: `dm-${senderId}`,
  });

  return created;
};

export const markMessagesAsRead = async (userId: number, partnerId: number) => {
  const readAt = new Date();
  const result = await db.message.updateMany({
    where: {
      senderId: partnerId,
      receiverId: userId,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt,
    },
  });

  return {
    count: result.count,
    readAt: result.count > 0 ? readAt : null,
  };
};

export const getConversation = async (userId: number, partnerId: number) => {
  const { readAt } = await markMessagesAsRead(userId, partnerId);

  const [partner, messages] = await Promise.all([
    db.user.findUnique({
      where: { id: partnerId },
      select: {
        id: true,
        username: true,
        fullname: true,
        profile: { select: { avatar: true } },
      },
    }),
    db.message.findMany({
      where: {
        OR: [
          { senderId: userId, receiverId: partnerId },
          { senderId: partnerId, receiverId: userId },
        ],
      },
      orderBy: {
        createdAt: "asc",
      },
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            fullname: true,
            profile: { select: { avatar: true } },
          },
        },
      },
    }),
  ]);

  const partnerWithStatus = partner
    ? { ...partner, isOnline: isUserOnline(partner.id) }
    : null;

  return { partner: partnerWithStatus, messages, readAt };
};

export const getConversationsList = async (userId: number) => {
  const allMessages = await db.message.findMany({
    where: {
      OR: [{ senderId: userId }, { receiverId: userId }],
    },
    orderBy: {
      createdAt: "desc",
    },
    include: {
      sender: {
        select: {
          id: true,
          username: true,
          fullname: true,
          profile: { select: { avatar: true } },
        },
      },
      receiver: {
        select: {
          id: true,
          username: true,
          fullname: true,
          profile: { select: { avatar: true } },
        },
      },
    },
  });

  const map = new Map<
    number,
    {
      partner: {
        id: number;
        username: string;
        fullname: string;
        lastSeen?: Date | null;
        isOnline?: boolean;
        profile?: { avatar?: string | null } | null;
      };
      lastMessage: {
        id: number;
        content: string;
        mediaUrl?: string | null;
        senderId: number;
        createdAt: Date;
      };
      unreadCount: number;
    }
  >();

  let totalUnread = 0;

  for (const msg of allMessages) {
    const isIncoming = msg.receiverId === userId;
    const partner = isIncoming ? msg.sender : msg.receiver;
    const isUnread = isIncoming && !msg.isRead;
    if (isUnread) totalUnread += 1;

    const existing = map.get(partner.id);
    if (!existing) {
      map.set(partner.id, {
        partner: { ...partner, isOnline: isUserOnline(partner.id) },
        lastMessage: {
          id: msg.id,
          content: msg.content,
          mediaUrl: msg.mediaUrl,
          senderId: msg.senderId,
          createdAt: msg.createdAt,
        },
        unreadCount: isUnread ? 1 : 0,
      });
    } else if (isUnread) {
      existing.unreadCount += 1;
    }
  }

  return {
    conversations: Array.from(map.values()),
    totalUnread,
  };
};

export const deleteMessage = async (userId: number, messageId: number) => {
  const message = await db.message.findUnique({
    where: { id: messageId },
  });

  if (!message) {
    throw new Error("Message not found");
  }

  if (message.senderId !== userId) {
    throw new Error("You can only delete your own messages");
  }

  await db.message.delete({
    where: { id: messageId },
  });

  return message;
};
