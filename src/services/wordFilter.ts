import db from "../db";

export const validateCleanContent = async (
  input?: string | Array<string | null | undefined> | null
): Promise<void> => {
  const texts = (Array.isArray(input) ? input : [input])
    .map((item) => (item || "").trim())
    .filter(Boolean);
  if (texts.length === 0) return;
  if (!db.blockedWord?.findMany) return;

  const activeWords = await db.blockedWord.findMany({
    where: { isActive: true },
    select: { word: true },
  });

  if (!activeWords.length) return;

  for (const entry of activeWords) {
    const escaped = entry.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    if (texts.some((text) => regex.test(text))) {
      throw new Error(
        `Your content contains a restricted word: "${entry.word}"`
      );
    }
  }
};

export const listBlockedWords = async () => {
  return await db.blockedWord.findMany({
    orderBy: { createdAt: "desc" },
  });
};

export const addBlockedWord = async (rawWord: string) => {
  const word = (rawWord || "").trim().toLowerCase();
  if (!word) {
    throw new Error("Word is required");
  }

  const existing = await db.blockedWord.findUnique({
    where: { word },
  });
  if (existing) {
    throw new Error("Word already exists in filter list");
  }

  return await db.blockedWord.create({
    data: { word, isActive: true },
  });
};

export const toggleBlockedWord = async (id: number) => {
  const existing = await db.blockedWord.findUnique({
    where: { id },
  });
  if (!existing) {
    throw new Error("Blocked word not found");
  }

  return await db.blockedWord.update({
    where: { id },
    data: { isActive: !existing.isActive },
  });
};

export const deleteBlockedWord = async (id: number) => {
  const existing = await db.blockedWord.findUnique({
    where: { id },
  });
  if (!existing) {
    throw new Error("Blocked word not found");
  }

  return await db.blockedWord.delete({
    where: { id },
  });
};

export const listThreadReports = async () => {
  return await db.threadReport.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      reporter: {
        select: { id: true, username: true, fullname: true },
      },
      thread: {
        select: {
          id: true,
          content: true,
          author: { select: { id: true, username: true, fullname: true } },
        },
      },
    },
  });
};


export const dismissThreadReport = async (reportId: number) => {
  const existing = await db.threadReport.findUnique({
    where: { id: reportId },
  });
  if (!existing) {
    throw new Error("Report not found");
  }

  return await db.threadReport.delete({
    where: { id: reportId },
  });
};

export const deleteReportedThread = async (threadId: number) => {
  const existing = await db.thread.findUnique({
    where: { id: threadId },
    select: { id: true },
  });
  if (!existing) {
    throw new Error("Thread not found");
  }

  return await db.thread.delete({
    where: { id: threadId },
  });
};
