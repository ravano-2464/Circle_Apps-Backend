import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  thread: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    delete: vi.fn(),
  },
  threadImage: {
    createMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  notification: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("../src/db", () => ({
  default: mockDb,
}));

vi.mock("../src/libs/socket", () => ({
  getIO: () => null,
  initSocket: vi.fn(),
}));

import { createApp } from "../src/app";

const app = createApp();
let tokenUser1: string;

beforeAll(() => {
  process.env.JWT_SECRET = "test-jwt-secret";
  tokenUser1 = jwt.sign({ id: 1 }, "test-jwt-secret", { expiresIn: "1h" });
});

describe("Thread API Integration Tests", () => {
  describe("GET /threads", () => {
    it("should return paginated threads and pagination metadata", async () => {
      mockDb.thread.findMany.mockResolvedValueOnce([
        { id: 2, content: "Hello Circle", userId: 1 },
      ]);
      mockDb.thread.count.mockResolvedValueOnce(15);

      const res = await request(app).get("/threads?page=1&limit=10");

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 15,
        totalPages: 2,
        hasNextPage: true,
        nextCursor: 2,
      });
    });
  });

  describe("POST /thread", () => {
    it("should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/thread").send({ content: "Test" });
      expect(res.status).toBe(401);
    });

    it("should create a thread when authenticated", async () => {
      mockDb.thread.create.mockResolvedValueOnce({
        id: 101,
        content: "New post #circle",
        userId: 1,
        threadId: null,
      });

      const res = await request(app)
        .post("/thread")
        .set("Authorization", `Bearer ${tokenUser1}`)
        .send({ content: "New post #circle" });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(true);
      expect(res.body.data.id).toBe(101);
    });
  });

  describe("PATCH /thread/:threadId", () => {
    it("should return 403 when non-owner tries to edit a thread", async () => {
      mockDb.thread.findFirst.mockResolvedValueOnce({
        id: 50,
        userId: 2,
        content: "Original",
      });

      const res = await request(app)
        .patch("/thread/50")
        .set("Authorization", `Bearer ${tokenUser1}`)
        .send({ content: "Hacked" });

      expect(res.status).toBe(403);
    });

    it("should update thread and set isEdited to true for the owner", async () => {
      mockDb.thread.findFirst.mockResolvedValueOnce({
        id: 50,
        userId: 1,
        content: "Original",
      });
      mockDb.thread.update.mockResolvedValueOnce({
        id: 50,
        userId: 1,
        content: "Updated content",
        isEdited: true,
      });

      const res = await request(app)
        .patch("/thread/50")
        .set("Authorization", `Bearer ${tokenUser1}`)
        .send({ content: "Updated content" });

      expect(res.status).toBe(200);
      expect(res.body.data.isEdited).toBe(true);
    });
  });

  describe("PATCH /thread/:threadId/pin", () => {
    it("should return 403 when non-owner tries to pin", async () => {
      mockDb.thread.findFirst.mockResolvedValueOnce({
        id: 60,
        userId: 99,
        threadId: null,
        isPinned: false,
      });

      const res = await request(app)
        .patch("/thread/60/pin")
        .set("Authorization", `Bearer ${tokenUser1}`);

      expect(res.status).toBe(403);
    });

    it("should pin thread for owner via transaction", async () => {
      mockDb.thread.findFirst.mockResolvedValueOnce({
        id: 60,
        userId: 1,
        threadId: null,
        isPinned: false,
      });
      mockDb.$transaction.mockImplementationOnce(
        async (
          cb: (tx: {
            thread: {
              updateMany: ReturnType<typeof vi.fn>;
              update: ReturnType<typeof vi.fn>;
            };
          }) => Promise<unknown>
        ) =>
        cb({
          thread: {
            updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            update: vi.fn().mockResolvedValue({ id: 60, isPinned: true }),
          },
        })
      );

      const res = await request(app)
        .patch("/thread/60/pin")
        .set("Authorization", `Bearer ${tokenUser1}`);

      expect(res.status).toBe(200);
      expect(res.body.pinned).toBe(true);
    });
  });

  describe("POST /thread/repost", () => {
    it("should create a quote thread and trigger REPOST notification", async () => {
      mockDb.thread.findFirst.mockResolvedValueOnce({
        id: 70,
        userId: 2,
        content: "Original post",
      });
      mockDb.thread.create.mockResolvedValueOnce({
        id: 71,
        userId: 1,
        repostOfId: 70,
        content: "Great point!",
      });
      mockDb.notification.create.mockResolvedValueOnce({ id: 1 });

      const res = await request(app)
        .post("/thread/repost")
        .set("Authorization", `Bearer ${tokenUser1}`)
        .send({ threadId: 70, content: "Great point!" });

      expect(res.status).toBe(200);
      expect(res.body.reposted).toBe(true);
      expect(res.body.message).toBe("Quote thread posted");
    });
  });

  describe("GET /search-threads", () => {
    it("should filter video threads when video=true", async () => {
      mockDb.thread.findMany.mockResolvedValueOnce([
        { id: 88, content: "Video clip", image: [{ image: "https://res.cloudinary.com/demo/video/upload/v1/clip.mp4" }] },
      ]);

      const res = await request(app).get("/search-threads?video=true");

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(mockDb.thread.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            image: expect.objectContaining({
              some: expect.objectContaining({ OR: expect.any(Array) }),
            }),
          }),
        })
      );
    });
  });
});
