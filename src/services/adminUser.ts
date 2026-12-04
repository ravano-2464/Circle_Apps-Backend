import { Prisma } from "@prisma/client";
import db from "../db";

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

  const conditions: Prisma.UserWhereInput[] = [];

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

  return db.user.update({
    where: { id: targetUserId },
    data: { suspendedUntil, suspendReason: normalizedReason },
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
};

export const unsuspendUser = async (targetUserId: number) => {
  const target = await db.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });

  if (!target) {
    throw new Error("User not found");
  }

  return db.user.update({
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

    await tx.user.delete({
      where: { id: targetUserId },
    });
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
    select: { id: true },
  });

  if (!target) {
    throw new Error("User not found");
  }

  return db.user.update({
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
};

export const unbanEmail = async (bannedEmailId: number) => {
  const existing = await db.bannedEmail.findUnique({
    where: { id: bannedEmailId },
  });

  if (!existing) {
    throw new Error("Banned email not found");
  }

  return db.bannedEmail.delete({
    where: { id: bannedEmailId },
  });
};
