import db from "../db";
import { structuredLog } from "./logger";

let intervalHandle: NodeJS.Timeout | null = null;

export const publishDueScheduledThreads = async (): Promise<number> => {
  if (typeof db?.thread?.updateMany !== "function") return 0;

  const result = await db.thread.updateMany({
    where: {
      status: "SCHEDULED",
      scheduledAt: { lte: new Date() },
    },
    data: {
      status: "PUBLISHED",
    },
  });

  if (result.count > 0) {
    structuredLog("info", "Published scheduled threads", {
      count: result.count,
    });
  }
  return result.count;
};

export const startScheduledThreadWorker = () => {
  if (process.env.NODE_ENV === "test" || intervalHandle) return;
  intervalHandle = setInterval(() => {
    void publishDueScheduledThreads().catch((err) => {
      structuredLog("error", "Scheduled thread worker failed", {
        error: (err as Error).message,
      });
    });
  }, 30 * 1000);
};
