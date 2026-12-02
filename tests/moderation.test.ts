import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
  userBlock: {
    findUnique: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
  },
  userMute: {
    findUnique: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
    findMany: vi.fn(),
  },
  thread: {
    findUnique: vi.fn(),
  },
  threadReport: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock("../src/db", () => ({
  default: mockDb,
}));

import { createApp } from "../src/app";

const app = createApp();
let tokenUser1: string;

beforeAll(() => {
  process.env.JWT_SECRET = "test-jwt-secret";
  tokenUser1 = jwt.sign({ id: 1 }, "test-jwt-secret", { expiresIn: "1h" });
});

describe("Moderation API Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST /moderation/block should return 400 when blocking yourself", async () => {
    const res = await request(app)
      .post("/moderation/block")
      .set("Authorization", `Bearer ${tokenUser1}`)
      .send({ targetUserId: 1 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/yourself/i);
  });

  it("POST /moderation/block should block a target user", async () => {
    mockDb.user.findUnique
      .mockResolvedValueOnce({ id: 1, role: "USER", suspendedUntil: null })
      .mockResolvedValueOnce({ id: 2 });
    mockDb.userBlock.findUnique.mockResolvedValueOnce(null);
    mockDb.userBlock.create.mockResolvedValueOnce({ id: 10 });

    const res = await request(app)
      .post("/moderation/block")
      .set("Authorization", `Bearer ${tokenUser1}`)
      .send({ targetUserId: 2 });

    expect(res.status).toBe(200);
    expect(res.body.data.blocked).toBe(true);
  });

  it("POST /moderation/mute should mute a target user", async () => {
    mockDb.user.findUnique
      .mockResolvedValueOnce({ id: 1, role: "USER", suspendedUntil: null })
      .mockResolvedValueOnce({ id: 2 });
    mockDb.userMute.findUnique.mockResolvedValueOnce(null);
    mockDb.userMute.create.mockResolvedValueOnce({ id: 11 });

    const res = await request(app)
      .post("/moderation/mute")
      .set("Authorization", `Bearer ${tokenUser1}`)
      .send({ targetUserId: 2 });

    expect(res.status).toBe(200);
    expect(res.body.data.muted).toBe(true);
  });

  it("GET /moderation/status/:targetUserId should return block & mute status", async () => {
    mockDb.userBlock.findUnique.mockResolvedValueOnce({ id: 10 });
    mockDb.userMute.findUnique.mockResolvedValueOnce(null);

    const res = await request(app)
      .get("/moderation/status/2")
      .set("Authorization", `Bearer ${tokenUser1}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ isBlocked: true, isMuted: false });
  });

  it("GET /moderation/blocked should return blocked users list", async () => {
    mockDb.userBlock.findMany.mockResolvedValueOnce([
      {
        createdAt: new Date().toISOString(),
        blocked: { id: 2, username: "spammer", fullname: "Spammer", profile: null },
      },
    ]);

    const res = await request(app)
      .get("/moderation/blocked")
      .set("Authorization", `Bearer ${tokenUser1}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].username).toBe("spammer");
  });

  it("GET /moderation/muted should return muted users list", async () => {
    mockDb.userMute.findMany.mockResolvedValueOnce([
      {
        createdAt: new Date().toISOString(),
        muted: { id: 3, username: "noisy", fullname: "Noisy", profile: null },
      },
    ]);

    const res = await request(app)
      .get("/moderation/muted")
      .set("Authorization", `Bearer ${tokenUser1}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].username).toBe("noisy");
  });

  it("POST /moderation/report should return 409 on duplicate report", async () => {
    mockDb.thread.findUnique.mockResolvedValueOnce({ id: 5 });
    mockDb.threadReport.findUnique.mockResolvedValueOnce({ id: 20 });

    const res = await request(app)
      .post("/moderation/report")
      .set("Authorization", `Bearer ${tokenUser1}`)
      .send({ threadId: 5, reason: "Spam" });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already reported/i);
  });

  it("POST /moderation/report should return 201 when reporting a thread", async () => {
    mockDb.thread.findUnique.mockResolvedValueOnce({ id: 5 });
    mockDb.threadReport.findUnique.mockResolvedValueOnce(null);
    mockDb.threadReport.create.mockResolvedValueOnce({
      id: 21,
      threadId: 5,
      reporterId: 1,
      reason: "Spam",
    });

    const res = await request(app)
      .post("/moderation/report")
      .set("Authorization", `Bearer ${tokenUser1}`)
      .send({ threadId: 5, reason: "Spam", details: "Bot links" });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe(true);
    expect(res.body.data.reason).toBe("Spam");
  });
});
