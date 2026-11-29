import http from "http";
import * as dotenv from "dotenv";
import pg from "pg";
import db from "./db";
import { createApp } from "./app";
import { initSocket } from "./libs/socket";

dotenv.config();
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

module.exports = pool;
