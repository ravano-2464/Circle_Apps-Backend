import { AppealStatus, AppealType } from "@prisma/client";
import db from "../db";
import { recordAdminAction } from "./auditLog";
import { createNotification } from "./notification";

export const createAppeal = async (
  userId: number,
  payload: {
    type: AppealType;
    reason: string;
    evidenceUrl?: string;
    targetThreadId?: number;
  }
) => {
  const cleanReason = (payload.reason || "").trim();
  if (!cleanReason || cleanReason.length < 10) {
    throw new Error("Appeal reason must be at least 10 characters");
  }

  const type: AppealType =
    payload.type === "CONTENT_REMOVAL"
      ? "CONTENT_REMOVAL"
      : "ACCOUNT_SUSPENSION";

  const existingPending = await db.appeal.findFirst({
    where: { userId, type, status: "PENDING" },
    select: { id: true },
  });

  if (existingPending) {
    throw new Error("You already have a pending appeal of this type");
  }

  return db.appeal.create({
    data: {
      userId,
      type,
      reason: cleanReason,
      evidenceUrl: payload.evidenceUrl?.trim() || null,
      targetThreadId: payload.targetThreadId || null,
    },
  });
};

export const listMyAppeals = async (userId: number) => {
  return db.appeal.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
};

export const listAppealsForAdmin = async (status?: AppealStatus | "ALL") => {
  const where =
    status && status !== "ALL" ? { status } : undefined;

  return db.appeal.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          fullname: true,
          email: true,
          suspendedUntil: true,
          suspendReason: true,
        },
      },
      reviewedBy: {
        select: { id: true, username: true, fullname: true },
      },
    },
  });
};

export const resolveAppeal = async (
  adminId: number,
  appealId: number,
  input: { status: "APPROVED" | "REJECTED"; adminResponse?: string }
) => {
  const appeal = await db.appeal.findUnique({
    where: { id: appealId },
  });

  if (!appeal) {
    throw new Error("Appeal not found");
  }

  if (appeal.status !== "PENDING") {
    throw new Error("Appeal has already been reviewed");
  }

  const status: AppealStatus =
    input.status === "APPROVED" ? "APPROVED" : "REJECTED";
  const adminResponse = input.adminResponse?.trim() || null;

  const updated = await db.$transaction(async (tx) => {
    const res = await tx.appeal.update({
      where: { id: appealId },
      data: {
        status,
        adminResponse,
        reviewedById: adminId,
        reviewedAt: new Date(),
      },
    });

    if (status === "APPROVED" && appeal.type === "ACCOUNT_SUSPENSION") {
      await tx.user.update({
        where: { id: appeal.userId },
        data: { suspendedUntil: null, suspendReason: null },
      });
    }

    return res;
  });

  await createNotification({
    type: "SYSTEM",
    recipientId: appeal.userId,
    actorId: adminId,
    threadId: appeal.targetThreadId,
  });

  await recordAdminAction({
    actorId: adminId,
    targetType: "APPEAL",
    targetId: appealId,
    action: status === "APPROVED" ? "APPEAL_APPROVE" : "APPEAL_REJECT",
    reason: adminResponse,
    metadata: { appellantId: appeal.userId, appealType: appeal.type },
  });

  return updated;
};
