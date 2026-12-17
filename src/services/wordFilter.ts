import db from "../db";
import { ReportStatus } from "@prisma/client";
import { destroyCloudinaryUrls } from "../middlewares/uploads";
import { recordAdminAction } from "./auditLog";
import { createNotification } from "./notification";

export type WordMatchMode = "CONTAINS" | "EXACT";

interface CachedBlockedWord {
  word: string;
  matchMode: WordMatchMode;
}

const CACHE_TTL_MS = 60 * 1000;
let cachedWords: CachedBlockedWord[] | null = null;
let cacheExpiresAt = 0;

export const invalidateBlockedWordCache = (): void => {
  cachedWords = null;
  cacheExpiresAt = 0;
};

const LEET_MAP: Record<string, string> = {
  "@": "a",
  "4": "a",
  "3": "e",
  "1": "i",
  "!": "i",
  "0": "o",
  "$": "s",
  "5": "s",
  "7": "t",
  "+": "t",
};

export const normalizeTextForFilter = (raw: string): {
  spaced: string;
  compact: string;
} => {
  const folded = raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[@431!0$57+]/g, (ch) => LEET_MAP[ch] || ch);

  const spaced = folded
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const compact = folded.replace(/[^a-z0-9]/g, "");

  return { spaced, compact };
};

const getActiveBlockedWords = async (): Promise<CachedBlockedWord[]> => {
  const now = Date.now();
  if (
    process.env.NODE_ENV !== "test" &&
    cachedWords !== null &&
    now < cacheExpiresAt
  ) {
    return cachedWords;
  }

  const rows = await db.blockedWord.findMany({
    where: { isActive: true },
    select: { word: true, matchMode: true },
  });

  const normalized: CachedBlockedWord[] = rows.map((row) => ({
    word: row.word,
    matchMode: row.matchMode === "EXACT" ? "EXACT" : "CONTAINS",
  }));

  if (process.env.NODE_ENV !== "test") {
    cachedWords = normalized;
    cacheExpiresAt = now + CACHE_TTL_MS;
  }

  return normalized;
};

export const validateCleanContent = async (
  input?: string | Array<string | null | undefined> | null
): Promise<void> => {
  const texts = (Array.isArray(input) ? input : [input])
    .map((item) => (item || "").trim())
    .filter(Boolean);
  if (texts.length === 0) return;
  if (!db.blockedWord?.findMany) return;

  const activeWords = await getActiveBlockedWords();
  if (!activeWords.length) return;

  const preparedTexts = texts.map((raw) => ({
    raw,
    ...normalizeTextForFilter(raw),
  }));

  for (const entry of activeWords) {
    const rawEscaped = entry.word.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
    const rawExactRegex = new RegExp("\\b" + rawEscaped + "\\b", "i");
    const normWord = normalizeTextForFilter(entry.word);
    const normEscaped = normWord.spaced.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
    const normExactRegex = normWord.spaced
      ? new RegExp("\\b" + normEscaped + "\\b", "i")
      : null;

    const matched = preparedTexts.some(({ raw, spaced, compact }) => {
      if (entry.matchMode === "EXACT") {
        return (
          rawExactRegex.test(raw) ||
          (normExactRegex ? normExactRegex.test(spaced) : false)
        );
      }

      if (rawExactRegex.test(raw)) return true;
      if (normExactRegex && normExactRegex.test(spaced)) return true;
      if (normWord.compact && normWord.compact.length >= 3 && compact.includes(normWord.compact)) {
        return true;
      }
      return false;
    });

    if (matched) {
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

export const addBlockedWord = async (
  rawWord: string,
  matchMode: WordMatchMode = "CONTAINS"
) => {
  const word = (rawWord || "").trim().toLowerCase();
  if (!word) {
    throw new Error("Word is required");
  }

  const normalizedMode: WordMatchMode = matchMode === "EXACT" ? "EXACT" : "CONTAINS";

  const existing = await db.blockedWord.findUnique({
    where: { word },
  });
  if (existing) {
    throw new Error("Word already exists in filter list");
  }

  const created = await db.blockedWord.create({
    data: { word, matchMode: normalizedMode, isActive: true },
  });
  invalidateBlockedWordCache();
  return created;
};

export const toggleBlockedWord = async (id: number) => {
  const existing = await db.blockedWord.findUnique({
    where: { id },
  });
  if (!existing) {
    throw new Error("Blocked word not found");
  }

  const updated = await db.blockedWord.update({
    where: { id },
    data: { isActive: !existing.isActive },
  });
  invalidateBlockedWordCache();
  return updated;
};

export const deleteBlockedWord = async (id: number) => {
  const existing = await db.blockedWord.findUnique({
    where: { id },
  });
  if (!existing) {
    throw new Error("Blocked word not found");
  }

  const deleted = await db.blockedWord.delete({
    where: { id },
  });
  invalidateBlockedWordCache();
  return deleted;
};

export const listThreadReports = async (status?: ReportStatus | "ALL") => {
  const where = status && status !== "ALL" ? { status } : undefined;
  return await db.threadReport.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      reporter: {
        select: { id: true, username: true, fullname: true },
      },
      reviewedBy: {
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

export const updateReportTicketStatus = async (
  adminId: number,
  reportId: number,
  status: ReportStatus,
  resolutionNote?: string
) => {
  const existing = await db.threadReport.findUnique({
    where: { id: reportId },
  });
  if (!existing) {
    throw new Error("Report not found");
  }

  const updated = await db.threadReport.update({
    where: { id: reportId },
    data: {
      status,
      reviewedById: adminId,
      reviewedAt: new Date(),
      resolutionNote: resolutionNote?.trim() || null,
    },
  });

  if (status === "ACTIONED" || status === "DISMISSED") {
    await createNotification({
      type: "SYSTEM",
      recipientId: existing.reporterId,
      actorId: adminId,
      threadId: existing.threadId,
    });
  }

  await recordAdminAction({
    actorId: adminId,
    targetType: "THREAD_REPORT",
    targetId: reportId,
    action: `REPORT_${status}`,
    reason: resolutionNote || null,
  });

  return updated;
};

export const dismissThreadReport = async (reportId: number, adminId?: number) => {
  const existing = await db.threadReport.findUnique({
    where: { id: reportId },
  });
  if (!existing) {
    throw new Error("Report not found");
  }

  if (typeof db?.threadReport?.update === "function") {
    const updated = await db.threadReport.update({
      where: { id: reportId },
      data: {
        status: "DISMISSED",
        reviewedById: adminId ?? null,
        reviewedAt: new Date(),
      },
    });
    if (adminId) {
      await createNotification({
        type: "SYSTEM",
        recipientId: existing.reporterId,
        actorId: adminId,
        threadId: existing.threadId,
      });
    }
    return updated;
  }

  return await db.threadReport.delete({
    where: { id: reportId },
  });
};

export const deleteReportedThread = async (threadId: number) => {
  const existing = await db.thread.findUnique({
    where: { id: threadId },
    select: {
      id: true,
      image: { select: { image: true } },
    },
  });
  if (!existing) {
    throw new Error("Thread not found");
  }

  const deleted = await db.thread.delete({
    where: { id: threadId },
  });

  if (existing.image?.length) {
    await destroyCloudinaryUrls(existing.image.map((img) => img.image));
  }

  return deleted;
};
