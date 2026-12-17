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

export interface AuditLogFilterOptions {
  actorId?: number;
  action?: string;
  targetType?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export const listAdminAuditLogs = async (options: AuditLogFilterOptions | number = {}) => {
  if (typeof db?.adminAuditLog?.findMany !== "function") {
    return { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } };
  }

  const opts: AuditLogFilterOptions =
    typeof options === "number" ? { limit: options } : options;
  const page = Math.max(1, Number(opts.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(opts.limit) || 20));

  const where: Prisma.AdminAuditLogWhereInput = {};
  if (opts.actorId) where.actorId = opts.actorId;
  if (opts.action?.trim()) where.action = opts.action.trim();
  if (opts.targetType?.trim()) where.targetType = opts.targetType.trim();
  if (opts.from || opts.to) {
    where.createdAt = {
      ...(opts.from ? { gte: new Date(opts.from) } : {}),
      ...(opts.to ? { lte: new Date(opts.to) } : {}),
    };
  }

  const [total, items] = await Promise.all([
    typeof db?.adminAuditLog?.count === "function"
      ? db.adminAuditLog.count({ where })
      : Promise.resolve(0),
    db.adminAuditLog.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        actor: {
          select: { id: true, username: true, fullname: true },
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
