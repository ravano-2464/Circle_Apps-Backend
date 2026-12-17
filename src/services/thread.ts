import db from "../db";
import { destroyCloudinaryUrls } from "../middlewares/uploads";
import { createNotification } from "./notification";
import { IThread } from "../types/app";
import { parsePollInput, pollInclude } from "./poll";
import { getExcludedUserIds, isBlockedBetween } from "./moderation";
import { validateCleanContent } from "./wordFilter";
import { assertNotSpam } from "./antiSpam";

export interface IPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  nextCursor?: number | null;
}

export const getThreads = async (
  page?: number,
  limit?: number,
  viewerId?: number,
  cursor?: number
) => {
  const excludedIds = await getExcludedUserIds(viewerId);
  const whereClause =
    excludedIds.length > 0
      ? { threadId: null, userId: { notIn: excludedIds } }
      : { threadId: null };
  const useCursor = cursor !== undefined && Number.isInteger(cursor) && cursor > 0;
  const shouldPaginate = useCursor || page !== undefined || limit !== undefined;
  const currentPage = Math.max(1, page || 1);
  const currentLimit = Math.min(50, Math.max(1, limit || 10));

  const [threads, total] = await Promise.all([
    db.thread.findMany({
      where: whereClause,
      orderBy: {
        id: "desc",
      },
      ...(useCursor
        ? {
            cursor: { id: cursor },
            skip: 1,
            take: currentLimit,
          }
        : shouldPaginate
        ? {
            skip: (currentPage - 1) * currentLimit,
            take: currentLimit,
          }
        : {}),
      include: {
        image: {
          select: {
            image: true,
          },
        },
        poll: {
          include: pollInclude,
        },
        author: {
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
        _count: {
          select: {
            replies: true,
            like: true,
            reposts: true,
          },
        },
        repostOf: {
          include: {
            image: { select: { image: true } },
            poll: { include: pollInclude },
            author: {
              select: {
                id: true,
                username: true,
                fullname: true,
                profile: { select: { avatar: true } },
              },
            },
            _count: {
              select: {
                replies: true,
                like: true,
                reposts: true,
              },
            },
          },
        },
      },
    }),
    db.thread.count({
      where: whereClause,
    }),
  ]);

  const effectiveLimit = shouldPaginate ? currentLimit : total || 1;
  const totalPages = Math.ceil(total / effectiveLimit);

  return {
    threads,
    pagination: {
      page: shouldPaginate ? currentPage : 1,
      limit: effectiveLimit,
      total,
      totalPages,
      hasNextPage: useCursor
        ? threads.length === currentLimit
        : shouldPaginate
        ? currentPage * currentLimit < total
        : false,
      nextCursor: threads.length > 0 ? threads[threads.length - 1].id : null,
    } satisfies IPaginationMeta,
  };
};

export const getThread = async (threadId: number) => {
  return await db.thread.findFirst({
    where: {
      id: threadId,
      threadId: null,
    },
    include: {
      image: {
          select: {
            image: true,
          },
        },
        poll: {
          include: pollInclude,
        },
      author: {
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
      _count: {
        select: {
          replies: true,
          like: true,
        },
      },
    },
  });
};

export const getThreadByUserId = async (userId: number) => {
  return await db.thread.findMany({
    where: {
      userId: userId,
      threadId: null,
    },
    orderBy: [{ isPinned: "desc" }, { id: "desc" }],
    include: {
      image: {
          select: {
            image: true,
          },
        },
        poll: {
          include: pollInclude,
        },
      author: {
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
      _count: {
        select: {
          replies: true,
          like: true,
        },
      },
    },
  });
};

export const getMyThreads = async (userId: number) => {
  return await db.thread.findMany({
    where: {
      userId: userId,
      threadId: null,
    },
    orderBy: [{ isPinned: "desc" }, { id: "desc" }],
    include: {
      image: {
          select: {
            image: true,
          },
        },
        poll: {
          include: pollInclude,
        },
      author: {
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
      _count: {
        select: {
          replies: true,
          like: true,
        },
      },
    },
  });
};

const notifyMentionedUsers = async (
  actorId: number,
  content: string | null | undefined,
  threadId: number
) => {
  if (!content || typeof db?.user?.findMany !== "function") return;
  const matches = content.match(/@([a-zA-Z0-9_]{2,30})/g);
  if (!matches || matches.length === 0) return;

  const usernames = Array.from(
    new Set(matches.map((m) => m.slice(1).toLowerCase()))
  ).slice(0, 10);

  const users = await db.user.findMany({
    where: {
      status: "ACTIVE",
      OR: usernames.map((u) => ({
        username: { equals: u, mode: "insensitive" },
      })),
    },
    select: { id: true },
  });

  for (const target of users) {
    if (target.id === actorId) continue;
    if (typeof db?.userBlock?.findFirst === "function") {
      const blocked = await isBlockedBetween(actorId, target.id);
      if (blocked) continue;
    }
    await createNotification({
      type: "MENTION",
      recipientId: target.id,
      actorId,
      threadId,
    });
  }
};

export const createThread = async (
  payload: IThread & {
    pollOptions?: unknown;
    pollDurationHours?: unknown;
    replyPermission?: "EVERYONE" | "FOLLOWING" | "MENTIONED_ONLY";
    status?: "PUBLISHED" | "DRAFT" | "SCHEDULED";
    scheduledAt?: string;
    isSensitive?: boolean | string;
    altTexts?: string[] | string;
  }
) => {
  const pollData = parsePollInput(payload.pollOptions, payload.pollDurationHours);
  await validateCleanContent([
    payload.content,
    ...(pollData?.options ?? []),
  ]);
  if (
    !payload.content &&
    (!payload.images || payload.images.length === 0) &&
    !pollData
  ) {
    throw new Error("Content or images are required to create a thread.");
  }

  const parentId = payload.threadId ? +payload.threadId : null;
  assertNotSpam(Number(payload.userId), payload.content, parentId ? "reply" : "thread");

  if (parentId && typeof db?.thread?.findUnique === "function") {
    const parent = await db.thread.findUnique({
      where: { id: parentId },
      select: { id: true, userId: true, content: true, replyPermission: true },
    });
    if (parent && parent.userId !== Number(payload.userId)) {
      if (parent.replyPermission === "FOLLOWING" && typeof db?.follow?.findFirst === "function") {
        const isAllowed = await db.follow.findFirst({
          where: {
            followerId: parent.userId,
            followingId: Number(payload.userId),
          },
          select: { id: true },
        });
        if (!isAllowed) {
          throw new Error("Only accounts the author follows can reply to this thread");
        }
      } else if (
        parent.replyPermission === "MENTIONED_ONLY" &&
        typeof db?.user?.findUnique === "function"
      ) {
        const actor = await db.user.findUnique({
          where: { id: Number(payload.userId) },
          select: { username: true },
        });
        const mentioned =
          actor?.username &&
          (parent.content || "")
            .toLowerCase()
            .includes("@" + actor.username.toLowerCase());
        if (!mentioned) {
          throw new Error("Only mentioned accounts can reply to this thread");
        }
      }
    }
  }

  let resolvedReplyPermission = payload.replyPermission;
  if (
    !resolvedReplyPermission &&
    !parentId &&
    typeof db?.user?.findUnique === "function"
  ) {
    const authorPrefs = await db.user.findUnique({
      where: { id: Number(payload.userId) },
      select: { defaultReplyPermission: true },
    });
    resolvedReplyPermission = authorPrefs?.defaultReplyPermission;
  }

  const requestedStatus =
    payload.status === "DRAFT" || payload.status === "SCHEDULED"
      ? payload.status
      : "PUBLISHED";
  const parsedScheduledAt =
    requestedStatus === "SCHEDULED" && payload.scheduledAt
      ? new Date(payload.scheduledAt)
      : null;
  const isSensitive =
    payload.isSensitive === true || payload.isSensitive === "true";

  const thread = await db.thread.create({
    data: {
      content: payload.content,
      userId: payload.userId,
      threadId: parentId,
      ...(resolvedReplyPermission ? { replyPermission: resolvedReplyPermission } : {}),
      ...(requestedStatus !== "PUBLISHED" ? { status: requestedStatus } : {}),
      ...(parsedScheduledAt ? { scheduledAt: parsedScheduledAt } : {}),
      ...(isSensitive ? { isSensitive: true } : {}),
    },
  });

  if (requestedStatus === "PUBLISHED") {
    await notifyMentionedUsers(Number(payload.userId), payload.content, thread.id);
  }

  if (pollData && !parentId) {
    const expiresAt = new Date(
      Date.now() + pollData.durationHours * 60 * 60 * 1000
    );
    await db.poll.create({
      data: {
        threadId: thread.id,
        expiresAt,
        options: {
          create: pollData.options.map((text) => ({ text })),
        },
      },
    });
  }

  if (parentId) {
    const parentThread = await db.thread.findUnique({
      where: { id: parentId },
      select: { id: true, userId: true },
    });
    if (parentThread) {
      await createNotification({
        type: "REPLY",
        recipientId: parentThread.userId,
        actorId: payload.userId,
        threadId: parentThread.id,
      });
    }
  }

  if (payload.images && payload.images.length > 0) {
    await db.threadImage.createMany({
      data: payload.images.map((image) => ({
        image: image.image,
        mediaType: /\.(mp4|webm|mov|m4v|ogg)(\?|$)|\/video\/upload\//i.test(image.image)
          ? "VIDEO"
          : "IMAGE",
        threadId: thread.id,
      })),
    });
  }

  return thread;
};

export const deleteThread = async (idThread: number, userId: number) => {
  const existedThread = await db.thread.findFirst({
    where: {
      id: idThread,
    },
    include: {
      image: {
        select: { image: true },
      },
    },
  });

  if (!existedThread) {
    throw new Error("Thread not found");
  }

  if (existedThread.userId !== userId) {
    throw new Error("You don't have permission to delete this thread");
  }

  const mediaUrls = (existedThread.image || []).map((img) => img.image);

  await db.thread.delete({
    where: {
      id: idThread,
    },
  });

  await db.threadImage.deleteMany({
    where: {
      threadId: idThread,
    },
  });

  if (mediaUrls.length > 0) {
    await destroyCloudinaryUrls(mediaUrls);
  }

  return true;
};

export const getReplies = async (
  threadId: number,
  page?: number,
  limit?: number
) => {
  const shouldPaginate = page !== undefined || limit !== undefined;
  const currentPage = Math.max(1, page || 1);
  const currentLimit = Math.min(50, Math.max(1, limit || 10));

  const [replies, total] = await Promise.all([
    db.thread.findMany({
      where: {
        threadId,
      },
      orderBy: {
        id: "desc",
      },
      ...(shouldPaginate
        ? {
            skip: (currentPage - 1) * currentLimit,
            take: currentLimit,
          }
        : {}),
      include: {
        image: {
          select: {
            image: true,
          },
        },
        poll: {
          include: pollInclude,
        },
        author: {
          include: {
            profile: {
              select: {
                avatar: true,
              },
            },
          },
        },
        _count: {
          select: {
            replies: true,
            like: true,
            reposts: true,
          },
        },
        repostOf: {
          include: {
            image: { select: { image: true } },
            poll: { include: pollInclude },
            author: {
              select: {
                id: true,
                username: true,
                fullname: true,
                profile: { select: { avatar: true } },
              },
            },
            _count: {
              select: {
                replies: true,
                like: true,
                reposts: true,
              },
            },
          },
        },
      },
    }),
    db.thread.count({
      where: {
        threadId,
      },
    }),
  ]);

  const effectiveLimit = shouldPaginate ? currentLimit : total || 1;
  const totalPages = Math.ceil(total / effectiveLimit);

  return {
    replies,
    pagination: {
      page: shouldPaginate ? currentPage : 1,
      limit: effectiveLimit,
      total,
      totalPages,
      hasNextPage: shouldPaginate ? currentPage * currentLimit < total : false,
    } satisfies IPaginationMeta,
  };
};

export const getTrendingHashtags = async (limit = 5) => {
  const threads = await db.thread.findMany({
    where: {
      threadId: null,
      content: {
        not: null,
      },
    },
    orderBy: {
      id: "desc",
    },
    take: 200,
    select: {
      content: true,
    },
  });

  const counts = new Map<string, { tag: string; count: number }>();
  const hashtagRegex = /#([a-zA-Z0-9_]+)/g;

  for (const t of threads) {
    if (!t.content) continue;
    const matches = t.content.matchAll(hashtagRegex);
    const seenInThread = new Set<string>();
    for (const match of matches) {
      const raw = match[1];
      const key = raw.toLowerCase();
      if (seenInThread.has(key)) continue;
      seenInThread.add(key);

      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { tag: "#" + raw, count: 1 });
      }
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
};

export const getThreadsByHashtag = async (tag: string) => {
  const cleanTag = tag.replace(/^#/, "");
  return await db.thread.findMany({
    where: {
      threadId: null,
      content: {
        contains: "#" + cleanTag,
        mode: "insensitive",
      },
    },
    orderBy: {
      id: "desc",
    },
    include: {
      image: {
          select: {
            image: true,
          },
        },
        poll: {
          include: pollInclude,
        },
      author: {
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
      _count: {
        select: {
          replies: true,
          like: true,
        },
      },
    },
  });
};

export const getFollowingThreads = async (
  userId: number,
  page?: number,
  limit?: number
) => {
  const shouldPaginate = page !== undefined || limit !== undefined;
  const currentPage = Math.max(1, page || 1);
  const currentLimit = Math.min(50, Math.max(1, limit || 10));

  const followingRows = await db.follow.findMany({
    where: {
      followerId: userId,
    },
    select: {
      followingId: true,
    },
  });

  const followingIds = followingRows.map((row) => row.followingId);

  if (followingIds.length === 0) {
    return {
      threads: [],
      pagination: {
        page: currentPage,
        limit: currentLimit,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
      } satisfies IPaginationMeta,
    };
  }

  const [threads, total] = await Promise.all([
    db.thread.findMany({
      where: {
        threadId: null,
        userId: {
          in: followingIds,
        },
      },
      orderBy: {
        id: "desc",
      },
      ...(shouldPaginate
        ? {
            skip: (currentPage - 1) * currentLimit,
            take: currentLimit,
          }
        : {}),
      include: {
        image: {
          select: {
            image: true,
          },
        },
        poll: {
          include: pollInclude,
        },
        author: {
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
        _count: {
          select: {
            replies: true,
            like: true,
            reposts: true,
          },
        },
        repostOf: {
          include: {
            image: { select: { image: true } },
            poll: { include: pollInclude },
            author: {
              select: {
                id: true,
                username: true,
                fullname: true,
                profile: { select: { avatar: true } },
              },
            },
            _count: {
              select: {
                replies: true,
                like: true,
                reposts: true,
              },
            },
          },
        },
      },
    }),
    db.thread.count({
      where: {
        threadId: null,
        userId: {
          in: followingIds,
        },
      },
    }),
  ]);

  const effectiveLimit = shouldPaginate ? currentLimit : total || 1;
  const totalPages = Math.ceil(total / effectiveLimit);

  return {
    threads,
    pagination: {
      page: shouldPaginate ? currentPage : 1,
      limit: effectiveLimit,
      total,
      totalPages,
      hasNextPage: shouldPaginate ? currentPage * currentLimit < total : false,
    } satisfies IPaginationMeta,
  };
};

export const searchThreads = async (
  query: string,
  mediaOnly = false,
  videoOnly = false
) => {
  const trimmed = query.trim();

  return await db.thread.findMany({
    where: {
      threadId: null,
      ...(trimmed
        ? {
            content: {
              contains: trimmed,
              mode: "insensitive",
            },
          }
        : {}),
      ...(videoOnly
        ? {
            image: {
              some: {
                OR: [
                  { image: { contains: "/video/upload/" } },
                  { image: { endsWith: ".mp4", mode: "insensitive" } },
                  { image: { endsWith: ".webm", mode: "insensitive" } },
                  { image: { endsWith: ".mov", mode: "insensitive" } },
                  { image: { endsWith: ".m4v", mode: "insensitive" } },
                  { image: { endsWith: ".ogg", mode: "insensitive" } },
                ],
              },
            },
          }
        : mediaOnly
        ? {
            image: {
              some: {},
            },
          }
        : {}),
    },
    orderBy: {
      id: "desc",
    },
    take: 30,
    include: {
      image: {
          select: {
            image: true,
          },
        },
        poll: {
          include: pollInclude,
        },
      author: {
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
      _count: {
        select: {
          replies: true,
          like: true,
        },
      },
    },
  });
};

export const updateThread = async (
  threadId: number,
  userId: number,
  content: string
) => {
  await validateCleanContent(content);
  const trimmed = (content || "").trim();
  if (!trimmed) {
    throw new Error("Content is required");
  }

  const existedThread = await db.thread.findFirst({
    where: { id: threadId },
  });

  if (!existedThread) {
    throw new Error("Thread not found");
  }

  if (existedThread.userId !== userId) {
    throw new Error("You do not have permission to edit this thread");
  }

  return await db.thread.update({
    where: { id: threadId },
    data: {
      content: trimmed,
      isEdited: true,
    },
  });
};

export const repostThread = async (
  userId: number,
  originalThreadId: number,
  quoteContent?: string
) => {
  const originalThread = await db.thread.findFirst({
    where: { id: originalThreadId },
  });

  if (!originalThread) {
    throw new Error("Thread not found");
  }

  const trimmedQuote = (quoteContent || "").trim();

  if (!trimmedQuote) {
    const existingRepost = await db.thread.findFirst({
      where: {
        userId,
        repostOfId: originalThreadId,
        content: null,
        threadId: null,
      },
    });

    if (existingRepost) {
      await db.thread.delete({
        where: { id: existingRepost.id },
      });
      return { reposted: false, message: "Repost removed", data: null };
    }
  }

  const created = await db.thread.create({
    data: {
      userId,
      repostOfId: originalThreadId,
      content: trimmedQuote || null,
    },
  });

  await createNotification({
    type: "REPOST",
    recipientId: originalThread.userId,
    actorId: userId,
    threadId: originalThread.id,
  });

  return {
    reposted: true,
    message: trimmedQuote ? "Quote thread posted" : "Thread reposted",
    data: created,
  };
};

export const togglePinThread = async (threadId: number, userId: number) => {
  const existedThread = await db.thread.findFirst({
    where: { id: threadId },
  });

  if (!existedThread) {
    throw new Error("Thread not found");
  }

  if (existedThread.userId !== userId) {
    throw new Error("You do not have permission to pin this thread");
  }

  if (existedThread.threadId !== null) {
    throw new Error("Only top-level threads can be pinned");
  }

  if (existedThread.isPinned) {
    const updated = await db.thread.update({
      where: { id: threadId },
      data: { isPinned: false },
    });
    return { pinned: false, message: "Thread unpinned", data: updated };
  }

  const updated = await db.$transaction(async (tx) => {
    await tx.thread.updateMany({
      where: { userId, isPinned: true },
      data: { isPinned: false },
    });
    return await tx.thread.update({
      where: { id: threadId },
      data: { isPinned: true },
    });
  });

  return { pinned: true, message: "Thread pinned to profile", data: updated };
};


export const getMyDraftsAndScheduled = async (userId: number) => {
  return db.thread.findMany({
    where: {
      userId,
      status: { in: ["DRAFT", "SCHEDULED"] },
    },
    orderBy: { create: "desc" },
    include: {
      image: { select: { image: true, altText: true, mediaType: true } },
    },
  });
};

export const publishDraftThread = async (userId: number, threadId: number) => {
  const existing = await db.thread.findUnique({
    where: { id: threadId },
    select: { id: true, userId: true, status: true, content: true },
  });
  if (!existing) throw new Error("Thread not found");
  if (existing.userId !== userId) throw new Error("Forbidden");

  const updated = await db.thread.update({
    where: { id: threadId },
    data: { status: "PUBLISHED", scheduledAt: null },
  });
  await notifyMentionedUsers(userId, existing.content, threadId);
  return updated;
};

export const suggestHashtags = async (query: string) => {
  const q = (query || "").replace(/^#/, "").trim().toLowerCase();
  const threads = await db.thread.findMany({
    where: { status: "PUBLISHED", content: { not: null } },
    take: 300,
    orderBy: { create: "desc" },
    select: { content: true },
  });

  const counts = new Map<string, number>();
  for (const t of threads) {
    const matches = (t.content || "").match(/#[a-zA-Z0-9_]+/g) || [];
    for (const tag of matches) {
      const clean = tag.slice(1).toLowerCase();
      if (!q || clean.includes(q)) {
        counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([tag, count]) => ({ tag, count }));
};
