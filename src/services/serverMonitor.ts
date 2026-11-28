import { EventEmitter } from "events";
import { NextFunction, Request, Response } from "express";
import db from "../db";

export type LogLevel = "success" | "warning" | "error";

export interface IRequestLog {
  id: number;
  timestamp: string;
  method: string;
  path: string;
  statusCode: number;
  level: LogLevel;
  durationMs: number;
}

export interface IServerStatsSnapshot {
  startedAt: string;
  uptimeSeconds: number;
  nodeVersion: string;
  platform: string;
  dbStatus: "connected" | "disconnected";
  memory: {
    rssMB: number;
    heapUsedMB: number;
    heapTotalMB: number;
  };
  stats: {
    total: number;
    success: number;
    warning: number;
    error: number;
    avgDurationMs: number;
  };
  logs: IRequestLog[];
}

const MAX_LOGS = 100;
const startedAt = new Date();
let logCounter = 0;
let totalRequests = 0;
let successCount = 0;
let warningCount = 0;
let errorCount = 0;
let totalDurationMs = 0;
const recentLogs: IRequestLog[] = [];

export const monitorEmitter = new EventEmitter();
monitorEmitter.setMaxListeners(50);

const classifyStatus = (statusCode: number): LogLevel => {
  if (statusCode >= 500) return "error";
  if (statusCode >= 400) return "warning";
  return "success";
};

export const checkDbStatus = async (): Promise<"connected" | "disconnected"> => {
  try {
    await db.$queryRaw`SELECT 1`;
    return "connected";
  } catch {
    return "disconnected";
  }
};

export const getServerSnapshot = async (): Promise<IServerStatsSnapshot> => {
  const mem = process.memoryUsage();
  const dbStatus = await checkDbStatus();

  return {
    startedAt: startedAt.toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    nodeVersion: process.version,
    platform: process.platform,
    dbStatus,
    memory: {
      rssMB: Number((mem.rss / 1024 / 1024).toFixed(1)),
      heapUsedMB: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
      heapTotalMB: Number((mem.heapTotal / 1024 / 1024).toFixed(1)),
    },
    stats: {
      total: totalRequests,
      success: successCount,
      warning: warningCount,
      error: errorCount,
      avgDurationMs:
        totalRequests > 0
          ? Number((totalDurationMs / totalRequests).toFixed(1))
          : 0,
    },
    logs: [...recentLogs],
  };
};

export const requestMonitorMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const path = req.originalUrl || req.url;

  // Skip internal monitor endpoints and browser favicon noise
  if (
    path.startsWith("/api/server-stats") ||
    path === "/favicon.ico" ||
    path === "/"
  ) {
    return next();
  }

  const startNs = process.hrtime.bigint();

  res.on("finish", () => {
    const durationMs = Number(
      (Number(process.hrtime.bigint() - startNs) / 1_000_000).toFixed(1)
    );
    const statusCode = res.statusCode;
    const level = classifyStatus(statusCode);

    totalRequests += 1;
    totalDurationMs += durationMs;
    if (level === "success") successCount += 1;
    else if (level === "warning") warningCount += 1;
    else errorCount += 1;

    const entry: IRequestLog = {
      id: ++logCounter,
      timestamp: new Date().toISOString(),
      method: req.method,
      path,
      statusCode,
      level,
      durationMs,
    };

    recentLogs.unshift(entry);
    if (recentLogs.length > MAX_LOGS) {
      recentLogs.pop();
    }

    monitorEmitter.emit("request", entry);
  });

  next();
};
