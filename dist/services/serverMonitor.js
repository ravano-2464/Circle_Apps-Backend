"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestMonitorMiddleware = exports.getServerSnapshot = exports.checkDbStatus = exports.monitorEmitter = void 0;
const events_1 = require("events");
const db_1 = __importDefault(require("../db"));
const MAX_LOGS = 100;
const startedAt = new Date();
let logCounter = 0;
let totalRequests = 0;
let successCount = 0;
let warningCount = 0;
let errorCount = 0;
let totalDurationMs = 0;
const recentLogs = [];
exports.monitorEmitter = new events_1.EventEmitter();
exports.monitorEmitter.setMaxListeners(50);
const classifyStatus = (statusCode) => {
    if (statusCode >= 500)
        return "error";
    if (statusCode >= 400)
        return "warning";
    return "success";
};
const checkDbStatus = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield db_1.default.$queryRaw `SELECT 1`;
        return "connected";
    }
    catch (_a) {
        return "disconnected";
    }
});
exports.checkDbStatus = checkDbStatus;
const getServerSnapshot = () => __awaiter(void 0, void 0, void 0, function* () {
    const mem = process.memoryUsage();
    const dbStatus = yield (0, exports.checkDbStatus)();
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
            avgDurationMs: totalRequests > 0
                ? Number((totalDurationMs / totalRequests).toFixed(1))
                : 0,
        },
        logs: [...recentLogs],
    };
});
exports.getServerSnapshot = getServerSnapshot;
const requestMonitorMiddleware = (req, res, next) => {
    const path = req.originalUrl || req.url;
    // Skip internal monitor endpoints and browser favicon noise
    if (path.startsWith("/api/server-stats") ||
        path === "/favicon.ico" ||
        path === "/") {
        return next();
    }
    const startNs = process.hrtime.bigint();
    res.on("finish", () => {
        const durationMs = Number((Number(process.hrtime.bigint() - startNs) / 1000000).toFixed(1));
        const statusCode = res.statusCode;
        const level = classifyStatus(statusCode);
        totalRequests += 1;
        totalDurationMs += durationMs;
        if (level === "success")
            successCount += 1;
        else if (level === "warning")
            warningCount += 1;
        else
            errorCount += 1;
        const entry = {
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
        exports.monitorEmitter.emit("request", entry);
    });
    next();
};
exports.requestMonitorMiddleware = requestMonitorMiddleware;
