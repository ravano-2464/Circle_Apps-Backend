import express from "express";
import http from "http";
import * as dotenv from "dotenv";
import db from "./db";
import router from "./routes";
import path from "path";
import cors from "cors";
import helmet from "helmet";
import { apiLimiter } from "./middlewares/rateLimiter";
import pg from "pg";
import {
  getServerSnapshot,
  monitorEmitter,
  requestMonitorMiddleware,
} from "./services/serverMonitor";
import { renderServerDashboardHtml } from "./views/dashboard";
import { initSocket } from "./libs/socket";

dotenv.config();
const PORT = process.env.PORT || 3000;

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use(cors());
app.use(apiLimiter);
app.use(requestMonitorMiddleware);
app.use("/uploads", express.static(path.join(__dirname, "src/uploads")));

app.get("/", (_req, res) => {
  res.type("html").send(renderServerDashboardHtml());
});

app.get("/favicon.ico", (_req, res) => {
  res.sendFile(path.resolve(__dirname, "assets/circle.png"));
});

app.get("/favicon.png", (_req, res) => {
  res.sendFile(path.resolve(__dirname, "assets/circle.png"));
});

app.get("/api/server-stats", async (_req, res) => {
  const snapshot = await getServerSnapshot();
  res.json(snapshot);
});

app.get("/api/server-stats/stream", async (req, res) => {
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

app.use(router);

const server = http.createServer(app);
initSocket(server);

server.listen(PORT, async () => {
  await db.$connect();
  console.log(`Server is running on port: ${PORT}`);
});

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.POSTGRES_URL,
});

module.exports = pool;
