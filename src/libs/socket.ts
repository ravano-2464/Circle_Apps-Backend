import http from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../utils/jwtUtils";
import { AuthMiddlewareData } from "../types/app";

let io: Server | null = null;

export const initSocket = (server: http.Server) => {
  io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error("Unauthorized"));
      }
      const decoded = jwt.verify(token, getJwtSecret()) as AuthMiddlewareData;
      socket.data.userId = decoded.id;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId;
    if (userId) {
      socket.join(`user:${userId}`);
    }
  });

  return io;
};

export const getIO = (): Server | null => io;
