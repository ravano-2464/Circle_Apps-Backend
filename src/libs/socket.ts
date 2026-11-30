import http from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../utils/jwtUtils";
import { AuthMiddlewareData } from "../types/app";
import { markMessagesAsRead } from "../services/message";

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

    socket.on("typing", (payload: { receiverId?: number }) => {
      const receiverId = Number(payload?.receiverId);
      if (userId && receiverId) {
        io?.to(`user:${receiverId}`).emit("typing", {
          senderId: userId,
        });
      }
    });

    socket.on("stop_typing", (payload: { receiverId?: number }) => {
      const receiverId = Number(payload?.receiverId);
      if (userId && receiverId) {
        io?.to(`user:${receiverId}`).emit("stop_typing", {
          senderId: userId,
        });
      }
    });

    socket.on("mark_read", async (payload: { partnerId?: number }) => {
      const partnerId = Number(payload?.partnerId);
      if (!userId || !partnerId) return;
      try {
        const { readAt } = await markMessagesAsRead(userId, partnerId);
        if (readAt) {
          io?.to(`user:${partnerId}`).emit("messages_read", {
            readerId: userId,
            partnerId,
            readAt,
          });
        }
      } catch (error) {
        console.error("Error marking messages as read via socket:", error);
      }
    });
  });

  return io;
};

export const getIO = (): Server | null => io;
