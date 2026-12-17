import db from "../db";

export const toggleBlockUser = async (blockerId: number, targetUserId: number) => {
  if (!targetUserId) {
    throw new Error("targetUserId is required");
  }
  if (blockerId === targetUserId) {
    throw new Error("You cannot block yourself");
  }

  const targetUser = await db.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });
  if (!targetUser) {
    throw new Error("User not found");
  }

  const existing = await db.userBlock.findUnique({
    where: {
      blockerId_blockedId: {
        blockerId,
        blockedId: targetUserId,
      },
    },
  });

  if (existing) {
    await db.userBlock.delete({
      where: { id: existing.id },
    });
    return { blocked: false };
  }

  await db.userBlock.create({
    data: {
      blockerId,
      blockedId: targetUserId,
    },
  });

  if (typeof db?.follow?.deleteMany === "function") {
    await db.follow.deleteMany({
      where: {
        OR: [
          { followerId: blockerId, followingId: targetUserId },
          { followerId: targetUserId, followingId: blockerId },
        ],
      },
    });
  }

  return { blocked: true };
};

export const toggleMuteUser = async (muterId: number, targetUserId: number) => {
  if (!targetUserId) {
    throw new Error("targetUserId is required");
  }
  if (muterId === targetUserId) {
    throw new Error("You cannot mute yourself");
  }

  const targetUser = await db.user.findUnique({
    where: { id: targetUserId },
    select: { id: true },
  });
  if (!targetUser) {
    throw new Error("User not found");
  }

  const existing = await db.userMute.findUnique({
    where: {
      muterId_mutedId: {
        muterId,
        mutedId: targetUserId,
      },
    },
  });

  if (existing) {
    await db.userMute.delete({
      where: { id: existing.id },
    });
    return { muted: false };
  }

  await db.userMute.create({
    data: {
      muterId,
      mutedId: targetUserId,
    },
  });

  return { muted: true };
};

export const getModerationStatus = async (
  userId: number,
  targetUserId: number
) => {
  const [block, mute] = await Promise.all([
    db.userBlock.findUnique({
      where: {
        blockerId_blockedId: {
          blockerId: userId,
          blockedId: targetUserId,
        },
      },
    }),
    db.userMute.findUnique({
      where: {
        muterId_mutedId: {
          muterId: userId,
          mutedId: targetUserId,
        },
      },
    }),
  ]);

  return {
    isBlocked: Boolean(block),
    isMuted: Boolean(mute),
  };
};

export const getExcludedUserIds = async (userId?: number): Promise<number[]> => {
  if (!userId) return [];

  const [blocks, blockedBy, mutes] = await Promise.all([
    db.userBlock.findMany({
      where: { blockerId: userId },
      select: { blockedId: true },
    }),
    db.userBlock.findMany({
      where: { blockedId: userId },
      select: { blockerId: true },
    }),
    db.userMute.findMany({
      where: { muterId: userId },
      select: { mutedId: true },
    }),
  ]);

  const excluded = new Set<number>();
  for (const b of blocks) excluded.add(b.blockedId);
  for (const b of blockedBy) excluded.add(b.blockerId);
  for (const m of mutes) excluded.add(m.mutedId);

  return Array.from(excluded);
};

export const getBlockedUserIds = async (userId?: number): Promise<number[]> => {
  if (!userId || typeof db?.userBlock?.findMany !== "function") return [];
  const [blocks, blockedBy] = await Promise.all([
    db.userBlock.findMany({
      where: { blockerId: userId },
      select: { blockedId: true },
    }),
    db.userBlock.findMany({
      where: { blockedId: userId },
      select: { blockerId: true },
    }),
  ]);
  const ids = new Set<number>();
  for (const b of blocks) ids.add(b.blockedId);
  for (const b of blockedBy) ids.add(b.blockerId);
  return Array.from(ids);
};

export const isBlockedBetween = async (
  userA: number,
  userB: number
): Promise<boolean> => {
  const block = await db.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA },
      ],
    },
    select: { id: true },
  });
  return Boolean(block);
};

export const reportThread = async (
  reporterId: number,
  threadId: number,
  reason: string,
  details?: string
) => {
  const cleanReason = (reason || "").trim();
  if (!threadId || !cleanReason) {
    throw new Error("threadId and reason are required");
  }

  const thread = await db.thread.findUnique({
    where: { id: threadId },
    select: { id: true },
  });
  if (!thread) {
    throw new Error("Thread not found");
  }

  const existing = await db.threadReport.findUnique({
    where: {
      threadId_reporterId: {
        threadId,
        reporterId,
      },
    },
  });

  if (existing) {
    throw new Error("You have already reported this thread");
  }

  return await db.threadReport.create({
    data: {
      threadId,
      reporterId,
      reason: cleanReason,
      details: details?.trim() || null,
    },
  });
};


export const getBlockedUsers = async (userId: number) => {
  const rows = await db.userBlock.findMany({
    where: { blockerId: userId },
    orderBy: { createdAt: "desc" },
    include: {
      blocked: {
        select: {
          id: true,
          username: true,
          fullname: true,
          profile: { select: { avatar: true, bio: true } },
        },
      },
    },
  });

  return rows.map((row) => ({
    ...row.blocked,
    blockedAt: row.createdAt,
  }));
};

export const getMutedUsers = async (userId: number) => {
  const rows = await db.userMute.findMany({
    where: { muterId: userId },
    orderBy: { createdAt: "desc" },
    include: {
      muted: {
        select: {
          id: true,
          username: true,
          fullname: true,
          profile: { select: { avatar: true, bio: true } },
        },
      },
    },
  });

  return rows.map((row) => ({
    ...row.muted,
    mutedAt: row.createdAt,
  }));
};
