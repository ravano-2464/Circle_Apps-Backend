import db from "../db";
import { createNotification } from "./notification";
import { IThread } from "../types/app";

export interface IPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
}

export const getThreads = async (page?: number, limit?: number) => {
  const shouldPaginate = page !== undefined || limit !== undefined;
  const currentPage = Math.max(1, page || 1);
  const currentLimit = Math.min(50, Math.max(1, limit || 10));

  const [threads, total] = await Promise.all([
    db.thread.findMany({
      where: {
        threadId: null,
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
    }),
    db.thread.count({
      where: {
        threadId: null,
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
    orderBy: {
      id: "desc",
    },
    include: {
      image: {
        select: {
          image: true,
        },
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
    orderBy: {
      id: "desc",
    },
    include: {
      image: {
        select: {
          image: true,
        },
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

export const createThread = async (payload: IThread) => {
  if (!payload.content && (!payload.images || payload.images.length === 0)) {
    throw new Error("Content or images are required to create a thread.");
  }

  const parentId = payload.threadId ? +payload.threadId : null;

  const thread = await db.thread.create({
    data: {
      content: payload.content,
      userId: payload.userId,
      threadId: parentId,
    },
  });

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
  });

  if (!existedThread) {
    throw new Error("Thread not found");
  }

  if (existedThread.userId !== userId) {
    throw new Error("You don't have permission to delete this thread");
  }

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
