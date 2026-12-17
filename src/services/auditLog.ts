import { Prisma } from "@prisma/client";
import db from "../db";

export interface RecordAdminActionParams {
  actorId: number;
  targetType: string;
  targetId?: number | null;
  action: string;
  reason?: string | null;
  metadata?: Prisma.InputJsonValue;
}

export const recordAdminAction = async (
  params: RecordAdminActionParams
): Promise<void> => {
  try {
    if (
      !Number.isInteger(params.actorId) ||
      params.actorId <= 0 ||
      typeof db?.adminAuditLog?.create !== "function"
    ) {
      return;
    }

    await db.adminAuditLog.create({
      data: {
        actorId: params.actorId,
        targetType: params.targetType,
        targetId: params.targetId ?? null,
        action: params.action,
        reason: params.reason ?? null,
        metadata: params.metadata,
      },
    });
  } catch (error) {
    console.error("Failed to record admin audit log:", error);
  }
};

export const listAdminAuditLogs = async (limit = 50) => {
  if (typeof db?.adminAuditLog?.findMany !== "function") return [];
  return db.adminAuditLog.findMany({
    take: Math.min(100, Math.max(1, limit)),
    orderBy: { createdAt: "desc" },
    include: {
      actor: {
        select: { id: true, username: true, fullname: true },
      },
    },
  });
};
