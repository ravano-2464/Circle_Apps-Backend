import { v2 as cloudinary } from "cloudinary";
import db from "../db";

let cachedCloudinaryUsage: { data: unknown; expiresAt: number } | null = null;
const CLOUDINARY_CACHE_MS = 15 * 60 * 1000;

const getCachedCloudinaryUsage = async () => {
  if (cachedCloudinaryUsage && Date.now() < cachedCloudinaryUsage.expiresAt) {
    return cachedCloudinaryUsage.data;
  }

  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    return { available: false };
  }

  try {
    const usage = await cloudinary.api.usage();
    const result = {
      available: true,
      plan: usage.plan,
      storageBytes: usage.storage?.usage ?? 0,
      storageLimit: usage.storage?.limit ?? 0,
      bandwidthBytes: usage.bandwidth?.usage ?? 0,
      bandwidthLimit: usage.bandwidth?.limit ?? 0,
      creditsUsed: usage.credits?.usage ?? 0,
      creditsLimit: usage.credits?.limit ?? 0,
    };
    cachedCloudinaryUsage = {
      data: result,
      expiresAt: Date.now() + CLOUDINARY_CACHE_MS,
    };
    return result;
  } catch {
    return { available: false };
  }
};

export const getAdminAnalytics = async () => {
  const [
    totalUsers,
    activeUsers,
    openReports,
    pendingAppeals,
    recentThreads,
    cloudinaryUsage,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { status: "ACTIVE" } }),
    db.threadReport.count({ where: { status: "OPEN" } }),
    db.appeal.count({ where: { status: "PENDING" } }),
    db.thread.findMany({
      take: 500,
      orderBy: { create: "desc" },
      select: { content: true, create: true },
    }),
    getCachedCloudinaryUsage(),
  ]);

  const hashtagCounts = new Map<string, number>();
  const threadDaily = new Map<string, number>();

  for (const t of recentThreads) {
    const dayKey = t.create.toISOString().slice(0, 10);
    threadDaily.set(dayKey, (threadDaily.get(dayKey) ?? 0) + 1);

    if (t.content) {
      const matches = t.content.match(/#[a-zA-Z0-9_]+/g) || [];
      for (const tag of matches) {
        const lower = tag.toLowerCase();
        hashtagCounts.set(lower, (hashtagCounts.get(lower) ?? 0) + 1);
      }
    }
  }

  const topHashtags = Array.from(hashtagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  const dailyThreads = Array.from(threadDaily.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-7)
    .map(([date, count]) => ({ date, count }));

  return {
    summary: {
      totalUsers,
      activeUsers,
      openReports,
      pendingAppeals,
    },
    topHashtags,
    dailyThreads,
    cloudinaryUsage,
  };
};
