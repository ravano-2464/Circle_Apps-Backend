import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  follow: {
    findFirst: vi.fn(),
    create: vi.fn(),
    deleteMany: vi.fn(),
  },
  notification: {
    create: vi.fn(),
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
}));

import { createApp } from "../src/app";

const app = createApp();
let tokenUser1: string;

beforeAll(() => {
  process.env.JWT_SECRET = "test-jwt-secret";
  tokenUser1 = jwt.sign({ id: 1 }, "test-jwt-secret", { expiresIn: "1h" });
});

describe("Follow API Integration Tests", () => {
  describe("POST /follow", () => {
    it("should return 401 when unauthenticated", async () => {
      const res = await request(app).post("/follow").send({ followingId: 2 });
      expect(res.status).toBe(401);
    });

    it("should follow a user, create notification, and emit follow_updated", async () => {
      mockDb.follow.findFirst.mockResolvedValueOnce(null);
      mockDb.follow.create.mockResolvedValueOnce({
        id: 1,
        followerId: 1,
        followingId: 2,
      });
      mockDb.notification.create.mockResolvedValueOnce({ id: 10 });

      const res = await request(app)
        .post("/follow")
        .set("Authorization", `Bearer ${tokenUser1}`)
        .send({ followingId: 2 });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Following successful");
      expect(mockEmit).toHaveBeenCalledWith("follow_updated", {
        followerId: 1,
        followingId: 2,
      });
    });

    it("should unfollow when follow relationship already exists", async () => {
      mockDb.follow.findFirst.mockResolvedValueOnce({
        id: 1,
        followerId: 1,
        followingId: 2,
      });
      mockDb.follow.deleteMany.mockResolvedValueOnce({ count: 1 });

      const res = await request(app)
        .post("/follow")
        .set("Authorization", `Bearer ${tokenUser1}`)
        .send({ followingId: 2 });

      expect(res.status).toBe(200);
      expect(res.body.message).toBe("Unfollowing successful");
    });
  });

  describe("POST /following-by-id", () => {
    it("should return isFollowedBy: true when target user follows current user", async () => {
      mockDb.follow.findFirst
        .mockResolvedValueOnce(null) // current user does not follow target
        .mockResolvedValueOnce({ id: 99 }); // target follows current user

      const res = await request(app)
        .post("/following-by-id")
        .set("Authorization", `Bearer ${tokenUser1}`)
        .send({ followingId: 2 });

      expect(res.status).toBe(200);
      expect(res.body.data).toBeNull();
      expect(res.body.isFollowedBy).toBe(true);
    });
  });
});
