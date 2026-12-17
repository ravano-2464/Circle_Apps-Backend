import { Prisma } from "@prisma/client";
import db from "../db";
import { disconnectUserSockets } from "../libs/socket";
import { recordAdminAction } from "./auditLog";

const MAX_SUSPEND_DAYS = 1825; // 5 years

export type AdminUserStatusFilter = "all" | "active" | "suspended" | "admin";

export interface ListUsersOptions {
  search?: string;
  status?: AdminUserStatusFilter;
  page?: number;
  limit?: number;
}

export const listUsersForAdmin = async (options: ListUsersOptions = {}) => {
  const query = options.search?.trim();
  const status = options.status || "all";
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(options.limit) || 10));
  const now = new Date();

  const conditions: Prisma.UserWhereInput[] = [{ status: "ACTIVE" }];

  if (query) {
    conditions.push({
      OR: [
        { username: { contains: query, mode: "insensitive" } },
        { fullname: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
      ],
    });
  }

  if (status === "admin") {
    conditions.push({ role: "ADMIN" });
  } else if (status === "suspended") {
    conditions.push({ suspendedUntil: { gt: now } });
  } else if (status === "active") {
    conditions.push({
      role: "USER",
      OR: [{ suspendedUntil: null }, { suspendedUntil: { lte: now } }],
    });
  }

  const where: Prisma.UserWhereInput | undefined =
    conditions.length > 0 ? { AND: conditions } : undefined;

  const [total, items] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: [{ role: "asc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        username: true,
        fullname: true,
        email: true,
        role: true,
        suspendedUntil: true,
        suspendReason: true,
        profile: {
          select: {
            avatar: true,
          },
        },
      },
    }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const getManageableTargetUser = async (
  adminId: number,
  targetUserId: number,
  action: "suspend" | "ban"
) => {
  if (adminId === targetUserId) {
    throw new Error(`You cannot ${action} your own account`);
  }

  const target = await db.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, username: true, email: true, role: true },
  });

  if (!target) {
    throw new Error("User not found");
  }

  if (target.role === "ADMIN") {
    throw new Error(`Cannot ${action} an admin account`);
  }

  return target;
};

export const suspendUser = async (
  adminId: number,
  targetUserId: number,
  days: number,
  reason?: string
) => {
  if (!Number.isInteger(days) || days < 1 || days > MAX_SUSPEND_DAYS) {
    throw new Error(
      `Suspend duration must be between 1 and ${MAX_SUSPEND_DAYS} days`
    );
  }

  await getManageableTargetUser(adminId, targetUserId, "suspend");

  const suspendedUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const normalizedReason = reason?.trim() || null;

  const updated = await db.user.update({
    where: { id: targetUserId },
    data: {
      suspendedUntil,
      suspendReason: normalizedReason,
      tokenVersion: { increment: 1 },
    },
    select: {
      id: true,
      username: true,
      fullname: true,
      email: true,
      role: true,
      suspendedUntil: true,
      suspendReason: true,
    },
  });
  disconnectUserSockets(targetUserId);
  await recordAdminAction({
    actorId: adminId,
    targetType: "USER",
    targetId: targetUserId,
    action: "USER_SUSPEND",
    reason: normalizedReason,
    metadata: { days, suspendedUntil: suspendedUntil.toISOString() },
  });
  return updated;
};

export const unsuspendUser = async (targetUserId: number, adminId?: number) => {
  const target = await db.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!target) {
    throw new Error("User not found");
  }

  const updated = await db.user.update({
    where: { id: targetUserId },
    data: { suspendedUntil: null, suspendReason: null },
    select: {
      id: true,
      username: true,
      fullname: true,
      email: true,
      role: true,
      suspendedUntil: true,
      suspendReason: true,
    },
  });
  if (adminId) {
    await recordAdminAction({
      actorId: adminId,
      targetType: "USER",
      targetId: targetUserId,
      action: "USER_UNSUSPEND",
    });
  }
  return updated;
};

export const banUserPermanently = async (
  adminId: number,
  targetUserId: number,
  reason?: string
) => {
  const target = await getManageableTargetUser(adminId, targetUserId, "ban");
  const normalizedEmail = target.email.trim().toLowerCase();
  const normalizedReason = reason?.trim() || null;

  await db.$transaction(async (tx) => {
    await tx.bannedEmail.upsert({
      where: { email: normalizedEmail },
      update: { reason: normalizedReason },
      create: {
        email: normalizedEmail,
        reason: normalizedReason,
      },
    });

    await tx.user.update({
      where: { id: targetUserId },
      data: {
        status: "BANNED",
        bannedAt: new Date(),
        tokenVersion: { increment: 1 },
        password: "[BANNED]",
        fullname: "Banned User",
        username: `banned_${targetUserId}_${Date.now()}`,
        email: `banned_${targetUserId}_${Date.now()}@banned.local`,
        suspendedUntil: null,
        suspendReason: normalizedReason,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      },
    });

    if (typeof tx.profile?.updateMany === "function") {
      await tx.profile.updateMany({
        where: { userId: targetUserId },
        data: { bio: null, avatar: null, cover: null },
      });
    }

    if (typeof tx.pushSubscription?.deleteMany === "function") {
      await tx.pushSubscription.deleteMany({
        where: { userId: targetUserId },
      });
    }
  });

  disconnectUserSockets(targetUserId);
  await recordAdminAction({
    actorId: adminId,
    targetType: "USER",
    targetId: targetUserId,
    action: "USER_BAN",
    reason: normalizedReason,
    metadata: { originalUsername: target.username, bannedEmail: normalizedEmail },
  });

  return {
    id: target.id,
    username: target.username,
    email: normalizedEmail,
  };
};

export const listBannedEmails = async () => {
  return db.bannedEmail.findMany({
    orderBy: { createdAt: "desc" },
  });
};

export const updateUserRole = async (
  adminId: number,
  targetUserId: number,
  role: "USER" | "ADMIN"
) => {
  if (role !== "USER" && role !== "ADMIN") {
    throw new Error("Invalid role");
  }

  if (adminId === targetUserId) {
    throw new Error("You cannot change your own role");
  }

  const target = await db.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true },
  });

  if (!target) {
    throw new Error("User not found");
  }

  if (target.role === "ADMIN" && role === "USER") {
    const activeAdminCount = await db.user.count({
      where: { role: "ADMIN", status: "ACTIVE" },
    });
    if (activeAdminCount <= 1) {
      throw new Error("Cannot demote the last active admin");
    }
  }

  const updated = await db.user.update({
    where: { id: targetUserId },
    data: {
      role,
      ...(role === "ADMIN" ? { suspendedUntil: null, suspendReason: null } : {}),
    },
    select: {
      id: true,
      username: true,
      fullname: true,
      email: true,
      role: true,
      suspendedUntil: true,
      suspendReason: true,
    },
  });
  await recordAdminAction({
    actorId: adminId,
    targetType: "USER",
    targetId: targetUserId,
    action: "USER_ROLE_CHANGE",
    metadata: { fromRole: target.role, toRole: role },
  });
  return updated;
};

export const unbanEmail = async (bannedEmailId: number, adminId?: number) => {
  const existing = await db.bannedEmail.findUnique({
    where: { id: bannedEmailId },
  });

  if (!existing) {
    throw new Error("Banned email not found");
  }

  const deleted = await db.bannedEmail.delete({
    where: { id: bannedEmailId },
  });
  if (adminId) {
    await recordAdminAction({
      actorId: adminId,
      targetType: "BANNED_EMAIL",
      targetId: bannedEmailId,
      action: "EMAIL_UNBAN",
      metadata: { email: existing.email },
    });
  }
  return deleted;
};
