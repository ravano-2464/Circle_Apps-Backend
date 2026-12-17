type SpamContext = "thread" | "reply" | "dm";

interface UserActivityEntry {
  timestamps: number[];
  recentTexts: Array<{ text: string; at: number }>;
}

const activityMap = new Map<string, UserActivityEntry>();

const LIMITS: Record<SpamContext, { maxCount: number; windowMs: number }> = {
  thread: { maxCount: 6, windowMs: 60 * 1000 },
  reply: { maxCount: 10, windowMs: 60 * 1000 },
  dm: { maxCount: 15, windowMs: 30 * 1000 },
};

const DUPLICATE_WINDOW_MS = 3 * 60 * 1000;

export const assertNotSpam = (
  userId: number,
  content: string | null | undefined,
  context: SpamContext
): void => {
  if (process.env.NODE_ENV === "test") return;
  if (!userId) return;

  const now = Date.now();
  const key = `${userId}:${context}`;
  const { maxCount, windowMs } = LIMITS[context];

  const entry = activityMap.get(key) || { timestamps: [], recentTexts: [] };
  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);
  entry.recentTexts = entry.recentTexts.filter(
    (item) => now - item.at < DUPLICATE_WINDOW_MS
  );

  if (entry.timestamps.length >= maxCount) {
    throw new Error(
      "Slow down! You are posting too frequently. Please wait a moment."
    );
  }

  const normalized = (content || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (normalized.length >= 6) {
    const isDuplicate = entry.recentTexts.some((item) => item.text === normalized);
    if (isDuplicate) {
      throw new Error(
        "Duplicate content detected. Please avoid posting identical messages repeatedly."
      );
    }
    entry.recentTexts.push({ text: normalized, at: now });
  }

  entry.timestamps.push(now);
  activityMap.set(key, entry);
};
