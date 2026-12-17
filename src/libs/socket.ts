import http from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import db from "../db";
import { getJwtSecret } from "../utils/jwtUtils";
import { AuthMiddlewareData } from "../types/app";
import { markMessagesAsRead } from "../services/message";
import { isBlockedBetween } from "../services/moderation";
import { configureSocketRedisAdapterIfEnabled } from "./storeAdapter";

let io: Server | null = null;
const onlineUsers = new Map<number, Set<string>>();
const socketEventWindow = new Map<string, { count: number; resetAt: number }>();

const allowSocketEvent = (socketId: string, event: string, limit = 15, windowMs = 5000): boolean => {
  const key = `${socketId}:${event}`;
  const now = Date.now();
  const entry = socketEventWindow.get(key);
  if (!entry || now > entry.resetAt) {
    socketEventWindow.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
};

const canInteractUsers = async (userA: number, userB: number): Promise<boolean> => {
  if (!userA || !userB || userA === userB) return false;
  if (typeof db?.userBlock?.findFirst !== "function") return true;
  return !(await isBlockedBetween(userA, userB));
};

export const isUserOnline = (userId: number): boolean => {
  const sockets = onlineUsers.get(userId);
  return Boolean(sockets && sockets.size > 0);
};

export const disconnectUserSockets = (userId: number): void => {
  onlineUsers.delete(userId);
  io?.in(`user:${userId}`).disconnectSockets(true);
};

export const verifySocketAccount = async (
  userId: number,
  tokenVersion?: number
): Promise<boolean> => {
  if (!Number.isInteger(userId) || userId <= 0) return false;
  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true, tokenVersion: true, suspendedUntil: true },
    });
    if (!user || user.status === "BANNED") return false;
    if (
      tokenVersion !== undefined &&
      user.tokenVersion !== undefined &&
      tokenVersion !== user.tokenVersion
    ) {
      return false;
    }
    if (user.suspendedUntil && user.suspendedUntil > new Date()) return false;
    return true;
  } catch {
    return false;
  }
};

export const initSocket = (server: http.Server) => {
  io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });
  void configureSocketRedisAdapterIfEnabled(io);

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error("Unauthorized"));
      }
      const decoded = jwt.verify(token, getJwtSecret()) as AuthMiddlewareData;
      const isValid = await verifySocketAccount(Number(decoded.id), decoded.tokenVersion);
      if (!isValid) {
        return next(new Error("Unauthorized"));
      }
      socket.data.userId = decoded.id;
      socket.data.tokenVersion = decoded.tokenVersion;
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
        void (async () => {
          const prefs =
            typeof db?.user?.findUnique === "function"
              ? await db.user.findUnique({
                  where: { id: userId },
                  select: { hideOnlineStatus: true },
                })
              : null;
          if (!prefs?.hideOnlineStatus) {
            io?.emit("user_status", {
              userId,
              isOnline: true,
              lastSeen: null,
            });
          }
        })();
      }
    }

    socket.on("typing", async (payload: { receiverId?: number }) => {
      const receiverId = Number(payload?.receiverId);
      if (!userId || !receiverId) return;
      if (!allowSocketEvent(socket.id, "typing")) return;
      if (!(await verifySocketAccount(userId, socket.data.tokenVersion))) {
        socket.disconnect(true);
        return;
      }
      if (!(await canInteractUsers(userId, receiverId))) return;
      io?.to(`user:${receiverId}`).emit("typing", {
        senderId: userId,
      });
    });

    socket.on("stop_typing", async (payload: { receiverId?: number }) => {
      const receiverId = Number(payload?.receiverId);
      if (!userId || !receiverId) return;
      if (!allowSocketEvent(socket.id, "stop_typing")) return;
      if (!(await verifySocketAccount(userId, socket.data.tokenVersion))) {
        socket.disconnect(true);
        return;
      }
      if (!(await canInteractUsers(userId, receiverId))) return;
      io?.to(`user:${receiverId}`).emit("stop_typing", {
        senderId: userId,
      });
    });

    socket.on("mark_read", async (payload: { partnerId?: number }) => {
      const partnerId = Number(payload?.partnerId);
      if (!userId || !partnerId) return;
      if (!allowSocketEvent(socket.id, "mark_read")) return;
      if (!(await verifySocketAccount(userId, socket.data.tokenVersion))) {
        socket.disconnect(true);
        return;
      }
      if (!(await canInteractUsers(userId, partnerId))) return;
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
      for (const key of socketEventWindow.keys()) {
        if (key.startsWith(`${socket.id}:`)) {
          socketEventWindow.delete(key);
        }
      }
      if (!userId) return;
      const sockets = onlineUsers.get(userId);
      if (!sockets) return;

      sockets.delete(socket.id);
      const remainingSockets = io ? await io.in(`user:${userId}`).fetchSockets() : [];
      if (sockets.size === 0 && remainingSockets.length === 0) {
        onlineUsers.delete(userId);
        const lastSeen = new Date();
        let hideStatus = false;
        try {
          const prefs = await db.user.findUnique({
            where: { id: userId },
            select: { hideOnlineStatus: true },
          });
          hideStatus = Boolean(prefs?.hideOnlineStatus);
          if (!hideStatus) {
            await db.user.update({
              where: { id: userId },
              data: { lastSeen },
            });
          }
        } catch (error) {
          console.error("Error updating user lastSeen:", error);
        }
        if (!hideStatus) {
          io?.emit("user_status", {
            userId,
            isOnline: false,
            lastSeen,
          });
        }
      }
    });
  });

  return io;
};

export const getIO = (): Server | null => io;
