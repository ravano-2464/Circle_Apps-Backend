import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
  userBlock: {
    findFirst: vi.fn().mockResolvedValue(null),
  },
  message: {
    create: vi.fn(),
    findMany: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../src/db", () => ({
  default: mockDb,
}));

const mockEmit = vi.hoisted(() => vi.fn());
vi.mock("../src/libs/socket", () => ({
  getIO: () => ({
    to: () => ({ emit: mockEmit }),
  }),
  initSocket: vi.fn(),
  isUserOnline: vi.fn().mockReturnValue(false),
}));

import { createApp } from "../src/app";

const app = createApp();
let tokenUser1: string;

beforeAll(() => {
  process.env.JWT_SECRET = "test-jwt-secret";
  tokenUser1 = jwt.sign({ id: 1 }, "test-jwt-secret", { expiresIn: "1h" });
});

describe("Direct Message (DM) API Integration Tests", () => {
  describe("GET /messages/conversations", () => {
    it("should return 401 when unauthenticated", async () => {
      const res = await request(app).get("/messages/conversations");
      expect(res.status).toBe(401);
    });

    it("should return grouped conversations and unread count", async () => {
      mockDb.message.findMany.mockResolvedValueOnce([
        {
          id: 1,
          content: "Hey!",
          senderId: 2,
          receiverId: 1,
          isRead: false,
          createdAt: new Date("2026-11-29T07:00:00Z"),
          sender: { id: 2, username: "agus", fullname: "Agus", profile: null },
          receiver: { id: 1, username: "ravano", fullname: "Ravano", profile: null },
        },
      ]);

      const res = await request(app)
        .get("/messages/conversations")
        .set("Authorization", `Bearer ${tokenUser1}`);

      expect(res.status).toBe(200);
      expect(res.body.totalUnread).toBe(1);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].partner.username).toBe("agus");
    });
  });

  describe("POST /messages", () => {
    it("should return 400 when sending message to yourself", async () => {
      const res = await request(app)
        .post("/messages")
        .set("Authorization", `Bearer ${tokenUser1}`)
        .send({ receiverId: 1, content: "Hello me" });

      expect(res.status).toBe(400);
    });

    it("should return 404 when recipient does not exist", async () => {
      mockDb.user.findUnique
        .mockResolvedValueOnce({ id: 1, role: "USER", suspendedUntil: null })
        .mockResolvedValueOnce(null);

      const res = await request(app)
        .post("/messages")
        .set("Authorization", `Bearer ${tokenUser1}`)
        .send({ receiverId: 999, content: "Hello" });

      expect(res.status).toBe(404);
    });

    it("should create message and emit receive_message via Socket.io", async () => {
      mockDb.user.findUnique
        .mockResolvedValueOnce({ id: 1, role: "USER", suspendedUntil: null })
        .mockResolvedValueOnce({ id: 2 });
      mockDb.message.create.mockResolvedValueOnce({
        id: 55,
        content: "Halo Agus!",
        senderId: 1,
        receiverId: 2,
        isRead: false,
      });

      const res = await request(app)
        .post("/messages")
        .set("Authorization", `Bearer ${tokenUser1}`)
        .send({ receiverId: 2, content: "Halo Agus!" });

      expect(res.status).toBe(200);
      expect(res.body.data.content).toBe("Halo Agus!");
      expect(mockEmit).toHaveBeenCalledWith(
        "receive_message",
        expect.objectContaining({ id: 55, content: "Halo Agus!" })
      );
    });
  });

  describe("DELETE /messages/:messageId", () => {
    it("should return 403 when trying to delete another user's message", async () => {
      mockDb.user.findUnique.mockResolvedValueOnce({ id: 1, role: "USER", suspendedUntil: null });
      mockDb.message.findUnique.mockResolvedValueOnce({ id: 99, senderId: 2, receiverId: 1 });

      const res = await request(app)
        .delete("/messages/99")
        .set("Authorization", `Bearer ${tokenUser1}`);

      expect(res.status).toBe(403);
    });

    it("should delete own message and emit message_deleted via Socket.io", async () => {
      mockDb.user.findUnique.mockResolvedValueOnce({ id: 1, role: "USER", suspendedUntil: null });
      mockDb.message.findUnique.mockResolvedValueOnce({ id: 55, senderId: 1, receiverId: 2 });
      mockDb.message.delete.mockResolvedValueOnce({ id: 55 });

      const res = await request(app)
        .delete("/messages/55")
        .set("Authorization", `Bearer ${tokenUser1}`);

      expect(res.status).toBe(200);
      expect(mockEmit).toHaveBeenCalledWith("message_deleted", {
        messageId: 55,
        senderId: 1,
        receiverId: 2,
      });
    });
  });

  describe("GET /messages/:partnerId", () => {
    it("should mark incoming unread messages as read and return chat history", async () => {
      mockDb.message.updateMany.mockResolvedValueOnce({ count: 1 });
      mockDb.user.findUnique
        .mockResolvedValueOnce({ id: 1, role: "USER", suspendedUntil: null })
        .mockResolvedValueOnce({
        id: 2,
        username: "agus",
        fullname: "Agus",
      });
      mockDb.message.findMany.mockResolvedValueOnce([
        { id: 55, content: "Halo Agus!", senderId: 1, receiverId: 2 },
      ]);

      const res = await request(app)
        .get("/messages/2")
        .set("Authorization", `Bearer ${tokenUser1}`);

      expect(res.status).toBe(200);
      expect(res.body.partner.username).toBe("agus");
      expect(res.body.data).toHaveLength(1);
    });
  });
});
