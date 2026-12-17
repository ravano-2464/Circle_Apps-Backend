import db from "../db";
import { destroyCloudinaryUrls } from "../middlewares/uploads";
import { isUserOnline } from "../libs/socket";
import { isBlockedBetween } from "./moderation";
import { validateCleanContent } from "./wordFilter";
import { assertNotSpam } from "./antiSpam";
import { sendPushToUser } from "../libs/webPush";

export const validateMessageRequest = async (
  senderId: number,
  receiverId: number,
  content: string,
  hasMedia: boolean
) => {
  const trimmed = (content || "").trim();
  assertNotSpam(senderId, trimmed, "dm");
  if (!trimmed && !hasMedia) {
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
  return trimmed;
};

export const sendMessage = async (
  senderId: number,
  receiverId: number,
  content: string,
  mediaUrl?: string,
  skipValidation = false,
  clientMessageId?: string,
  replyToMessageId?: number
) => {
  const cleanMediaUrl = mediaUrl?.trim() || null;
  const cleanClientMsgId = clientMessageId?.trim() || null;
  const trimmed = skipValidation
    ? (content || "").trim()
    : await validateMessageRequest(
        senderId,
        receiverId,
        content,
        Boolean(cleanMediaUrl)
      );

  if (cleanClientMsgId && typeof db?.message?.findFirst === "function") {
    const existing = await db.message.findFirst({
      where: { senderId, clientMessageId: cleanClientMsgId },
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
    if (existing) {
      return existing;
    }
  }

  const created = await db.message.create({
    data: {
      senderId,
      receiverId,
      content: trimmed,
      mediaUrl: cleanMediaUrl,
      ...(cleanClientMsgId ? { clientMessageId: cleanClientMsgId } : {}),
      ...(replyToMessageId ? { replyToMessageId } : {}),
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
  let receiptsDisabled = false;
  if (typeof db?.user?.findMany === "function") {
    const users = await db.user.findMany({
      where: { id: { in: [userId, partnerId] } },
      select: { disableReadReceipts: true },
    });
    receiptsDisabled = users.some((u) => u.disableReadReceipts);
  }

  const readAt = receiptsDisabled ? null : new Date();
  const result = await db.message.updateMany({
    where: {
      senderId: partnerId,
      receiverId: userId,
      isRead: false,
    },
    data: {
      isRead: true,
      ...(readAt ? { readAt } : {}),
    },
  });

  return {
    count: result.count,
    readAt: !receiptsDisabled && result.count > 0 ? readAt : null,
  };
};

export const getConversation = async (
  userId: number,
  partnerId: number,
  cursor?: number,
  limit?: number
) => {
  const { readAt } = await markMessagesAsRead(userId, partnerId);
  const useCursor = cursor !== undefined && Number.isInteger(cursor) && cursor > 0;
  const takeCount = limit ? Math.min(100, Math.max(1, limit)) : undefined;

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
      ...(useCursor
        ? {
            cursor: { id: cursor },
            skip: 1,
            take: takeCount ?? 50,
          }
        : takeCount
        ? { take: takeCount }
        : {}),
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

  const hideStatus = (partner as { hideOnlineStatus?: boolean } | null)?.hideOnlineStatus;
  const partnerWithStatus = partner
    ? {
        ...partner,
        isOnline: hideStatus ? false : isUserOnline(partner.id),
        lastSeen: hideStatus ? null : (partner as { lastSeen?: Date | null }).lastSeen ?? null,
      }
    : null;

  const nextCursor = messages.length > 0 ? messages[messages.length - 1].id : null;
  return { partner: partnerWithStatus, messages, readAt, nextCursor };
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
          hideOnlineStatus: true,
          lastSeen: true,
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

  if (message.mediaUrl) {
    await destroyCloudinaryUrls([message.mediaUrl]);
  }

  return message;
};


export const toggleMessageReaction = async (
  userId: number,
  messageId: number,
  rawEmoji: string
) => {
  const emoji = (rawEmoji || "").trim().slice(0, 16);
  if (!emoji) {
    throw new Error("Emoji is required");
  }

  const message = await db.message.findUnique({
    where: { id: messageId },
    select: { id: true, senderId: true, receiverId: true },
  });

  if (!message) {
    throw new Error("Message not found");
  }

  if (message.senderId !== userId && message.receiverId !== userId) {
    throw new Error("You do not have access to react to this message");
  }

  const existing = await db.messageReaction.findUnique({
    where: {
      messageId_userId_emoji: {
        messageId,
        userId,
        emoji,
      },
    },
  });

  if (existing) {
    await db.messageReaction.delete({ where: { id: existing.id } });
  } else {
    await db.messageReaction.create({
      data: { messageId, userId, emoji },
    });
  }

  const reactions = await db.messageReaction.findMany({
    where: { messageId },
    select: { id: true, userId: true, emoji: true },
  });

  return {
    messageId,
    senderId: message.senderId,
    receiverId: message.receiverId,
    reactions,
  };
};

export const searchConversationMessages = async (
  userId: number,
  partnerId: number,
  query: string
) => {
  const q = (query || "").trim();
  if (!q) return [];

  return db.message.findMany({
    where: {
      AND: [
        {
          OR: [
            { senderId: userId, receiverId: partnerId },
            { senderId: partnerId, receiverId: userId },
          ],
        },
        {
          content: { contains: q, mode: "insensitive" },
        },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
};
