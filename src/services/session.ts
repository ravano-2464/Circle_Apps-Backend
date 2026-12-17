import crypto from "crypto";
import db from "../db";
import { disconnectUserSockets } from "../libs/socket";

export const hashSessionToken = (token: string): string =>
  crypto.createHash("sha256").update(token).digest("hex");

export const createUserSession = async (params: {
  userId: number;
  token: string;
  userAgent?: string;
  ipAddress?: string;
}): Promise<string | null> => {
  if (typeof db?.userSession?.create !== "function") {
    return null;
  }

  const session = await db.userSession.create({
    data: {
      userId: params.userId,
      tokenHash: hashSessionToken(params.token),
      userAgent: params.userAgent?.slice(0, 255) || null,
      ipAddress: params.ipAddress?.slice(0, 64) || null,
    },
    select: { id: true },
  });

  return session.id;
};

export const listUserSessions = async (
  userId: number,
  currentTokenHash?: string
) => {
  if (typeof db?.userSession?.findMany !== "function") return [];

  const sessions = await db.userSession.findMany({
    where: { userId, revokedAt: null },
    orderBy: { lastActiveAt: "desc" },
    select: {
      id: true,
      tokenHash: true,
      userAgent: true,
      ipAddress: true,
      lastActiveAt: true,
      createdAt: true,
    },
  });

  return sessions.map((s) => ({
    id: s.id,
    userAgent: s.userAgent,
    ipAddress: s.ipAddress,
    lastActiveAt: s.lastActiveAt,
    createdAt: s.createdAt,
    isCurrent: currentTokenHash ? s.tokenHash === currentTokenHash : false,
  }));
};

export const revokeUserSession = async (userId: number, sessionId: string) => {
  const existing = await db.userSession.findFirst({
    where: { id: sessionId, userId, revokedAt: null },
    select: { id: true },
  });

  if (!existing) {
    throw new Error("Session not found");
  }

  await db.userSession.update({
    where: { id: sessionId },
    data: { revokedAt: new Date() },
  });
};

export const revokeAllUserSessions = async (userId: number) => {
  await db.$transaction(async (tx) => {
    await tx.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await tx.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
  });

  disconnectUserSockets(userId);
};
