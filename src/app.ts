import "./polyfills";
import express from "express";
import path from "path";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import db from "./db";
import router from "./routes";
import { swaggerSpec } from "./docs/swagger";
import { apiLimiter } from "./middlewares/rateLimiter";
import { globalErrorHandler, notFoundHandler } from "./middlewares/errorHandler";
import authentication from "./middlewares/authentication";
import { requireAdmin } from "./middlewares/adminAuth";
import { requireTelemetryAccess } from "./middlewares/telemetryAuth";
import { requestIdMiddleware } from "./libs/logger";
import { initSentryIfConfigured, setupSentryExpressErrorHandler } from "./libs/sentry";
import { startScheduledThreadWorker } from "./libs/scheduler";
import { getThreadOgMeta, getUserOgMeta } from "./controllers/og";
import {
  getServerSnapshot,
  monitorEmitter,
  requestMonitorMiddleware,
} from "./services/serverMonitor";
import { renderServerDashboardHtml } from "./views/dashboard";

export const createApp = () => {
  initSentryIfConfigured();
  startScheduledThreadWorker();
  const app = express();
  app.use(requestIdMiddleware);
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(
    helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false })
  );
  app.use(cors());
  app.use(apiLimiter);
  app.use(requestMonitorMiddleware);
  app.use("/uploads", express.static(path.join(__dirname, "uploads")));

  app.get("/", (_req, res) => {
    res.status(200).json({ status: "ok", service: "Circle App Backend" });
  });

  app.get("/admin/telemetry", requireTelemetryAccess, (_req, res) => {
    res.type("html").send(renderServerDashboardHtml());
  });

  app.get("/favicon.ico", (_req, res) => {
    res.sendFile(path.resolve(__dirname, "assets/circle.png"));
  });

  app.get("/favicon.png", (_req, res) => {
    res.sendFile(path.resolve(__dirname, "assets/circle.png"));
  });

  app.get("/api/v1/health", async (_req, res) => {
    const start = Date.now();
    const mem = process.memoryUsage();
    const memory = {
      rssMB: Number((mem.rss / 1024 / 1024).toFixed(2)),
      heapUsedMB: Number((mem.heapUsed / 1024 / 1024).toFixed(2)),
      heapTotalMB: Number((mem.heapTotal / 1024 / 1024).toFixed(2)),
    };

    try {
      await db.$queryRaw`SELECT 1`;
      res.status(200).json({
        status: "ok",
        timestamp: new Date().toISOString(),
        uptimeSeconds: Number(process.uptime().toFixed(2)),
        database: {
          status: "up",
          latencyMs: Date.now() - start,
        },
        memory,
      });
    } catch (error) {
      res.status(503).json({
        status: "error",
        timestamp: new Date().toISOString(),
        uptimeSeconds: Number(process.uptime().toFixed(2)),
        database: {
          status: "down",
          latencyMs: Date.now() - start,
        },
        memory,
      });
    }
  });

  app.get("/api/server-stats", requireTelemetryAccess, async (_req, res) => {
    const snapshot = await getServerSnapshot();
    res.json(snapshot);
  });

  app.get("/api/server-stats/stream", requireTelemetryAccess, async (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const sendEvent = async (eventName: string) => {
      const snapshot = await getServerSnapshot();
      res.write(`event: ${eventName}\n`);
      res.write(`data: ${JSON.stringify(snapshot)}\n\n`);
    };

    await sendEvent("snapshot");

    const onRequest = () => {
      void sendEvent("request");
    };

    monitorEmitter.on("request", onRequest);
    const heartbeat = setInterval(() => {
      void sendEvent("snapshot");
    }, 2000);

    req.on("close", () => {
      monitorEmitter.off("request", onRequest);
      clearInterval(heartbeat);
    });
  });

  const docsGuards =
    process.env.NODE_ENV === "production"
      ? [authentication, requireAdmin]
      : [];

  app.get("/og/thread/:id", getThreadOgMeta);
  app.get("/og/user/:username", getUserOgMeta);

  app.get("/api-docs.json", ...docsGuards, (_req, res) => {
    res.json(swaggerSpec);
  });

  app.use(
    "/api-docs",
    ...docsGuards,
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: "Circle Apps API Docs",
      swaggerOptions: {
        persistAuthorization: true,
      },
    })
  );

  app.use(router);
  setupSentryExpressErrorHandler(app);
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
};
