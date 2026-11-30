import http from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import db from "../db";
import { getJwtSecret } from "../utils/jwtUtils";
import { AuthMiddlewareData } from "../types/app";
import { markMessagesAsRead } from "../services/message";

let io: Server | null = null;
const onlineUsers = new Map<number, Set<string>>();

export const isUserOnline = (userId: number): boolean => {
  const sockets = onlineUsers.get(userId);
  return Boolean(sockets && sockets.size > 0);
};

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
    const userId = Number(socket.data.userId);
    if (userId) {
      socket.join(`user:${userId}`);

      let sockets = onlineUsers.get(userId);
      if (!sockets) {
        sockets = new Set<string>();
        onlineUsers.set(userId, sockets);
      }
      const wasOffline = sockets.size === 0;
      sockets.add(socket.id);

      if (wasOffline) {
        io?.emit("user_status", {
          userId,
          isOnline: true,
          lastSeen: null,
        });
      }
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

    socket.on("disconnect", async () => {
      if (!userId) return;
      const sockets = onlineUsers.get(userId);
      if (!sockets) return;

      sockets.delete(socket.id);
      if (sockets.size === 0) {
        onlineUsers.delete(userId);
        const lastSeen = new Date();
        try {
          await db.user.update({
            where: { id: userId },
            data: { lastSeen },
          });
        } catch (error) {
          console.error("Error updating user lastSeen:", error);
        }
        io?.emit("user_status", {
          userId,
          isOnline: false,
          lastSeen,
        });
      }
    });
  });

  return io;
};

export const getIO = (): Server | null => io;
