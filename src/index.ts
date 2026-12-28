import "./polyfills";
import http from "http";
import * as dotenv from "dotenv";
import pg from "pg";
import db from "./db";
import { createApp } from "./app";
import { getIO, initSocket } from "./libs/socket";

dotenv.config();
import { initSentryIfConfigured } from "./libs/sentry";
initSentryIfConfigured();
const PORT = process.env.PORT || 3000;

const app = createApp();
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

let isShuttingDown = false;

const gracefulShutdown = async (signal: string) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\nReceived ${signal}. Starting graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    console.error("Graceful shutdown timed out. Forcing exit.");
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    const io = getIO();
    if (io) {
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
      });
      console.log("Socket.IO server closed.");
    }

    if (server.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      console.log("HTTP server closed.");
    }

    await db.$disconnect();
    console.log("Prisma disconnected.");

    await pool.end();
    console.log("PostgreSQL pool closed.");

    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (error) {
    console.error("Error during graceful shutdown:", error);
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
};

process.on("SIGTERM", () => {
  void gracefulShutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void gracefulShutdown("SIGINT");
});

module.exports = pool;
