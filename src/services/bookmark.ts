import db from "../db";

export const toggleBookmark = async (threadId: number, userId: number) => {
  const existedThread = await db.thread.findFirst({
    where: { id: threadId },
  });

  if (!existedThread) {
    throw new Error("Thread not found");
  }

  const existedBookmark = await db.bookmark.findFirst({
    where: {
      threadId,
      userId,
    },
  });

  if (existedBookmark) {
    await db.bookmark.delete({
      where: {
        id: existedBookmark.id,
      },
    });
    return { bookmarked: false, message: "Thread removed from bookmarks" };
  }

  await db.bookmark.create({
    data: {
      threadId,
      userId,
    },
  });

  return { bookmarked: true, message: "Thread saved to bookmarks" };
};

export const getMyBookmarks = async (userId: number) => {
  const bookmarks = await db.bookmark.findMany({
    where: {
      userId,
    },
    orderBy: {
      createdAt: "desc",
    },
    include: {
      thread: {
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
      },
    },
  });

  return bookmarks.map((b) => b.thread);
};

export const getBookmarkStatus = async (threadId: number, userId: number) => {
  const bookmark = await db.bookmark.findFirst({
    where: {
      threadId,
      userId,
    },
  });

  return Boolean(bookmark);
};
