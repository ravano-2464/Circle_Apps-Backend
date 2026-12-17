import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  bannedEmail: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
  },
  $transaction: vi.fn(async (cb) => cb(mockDb)),
  blockedWord: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  thread: {
    findUnique: vi.fn(),
    delete: vi.fn(),
  },
  threadReport: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../src/db", () => ({
  default: mockDb,
}));

import { createApp } from "../src/app";
import { validateCleanContent } from "../src/services/wordFilter";
import { updateProfile } from "../src/services/profile";

const app = createApp();
let tokenUser: string;
let tokenAdmin: string;

beforeAll(() => {
  process.env.JWT_SECRET = "test-jwt-secret";
  tokenUser = jwt.sign({ id: 1 }, "test-jwt-secret", { expiresIn: "1h" });
  tokenAdmin = jwt.sign({ id: 3 }, "test-jwt-secret", { expiresIn: "1h" });
});

describe("Admin Panel & Word Filter API Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /admin/blocked-words should return 403 for non-admin user", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({ role: "USER" });

    const res = await request(app)
      .get("/admin/blocked-words")
      .set("Authorization", `Bearer ${tokenUser}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/admin/i);
  });

  it("POST /admin/blocked-words should allow admin to add a word", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({ role: "ADMIN" });
    mockDb.blockedWord.findUnique.mockResolvedValueOnce(null);
    mockDb.blockedWord.create.mockResolvedValueOnce({
      id: 1,
      word: "kekerasan",
      isActive: true,
    });

    const res = await request(app)
      .post("/admin/blocked-words")
      .set("Authorization", `Bearer ${tokenAdmin}`)
      .send({ word: "Kekerasan" });

    expect(res.status).toBe(201);
    expect(res.body.data.word).toBe("kekerasan");
    expect(res.body.data.isActive).toBe(true);
  });

  it("PATCH /admin/blocked-words/:id/toggle should toggle isActive", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({ role: "ADMIN" });
    mockDb.blockedWord.findUnique.mockResolvedValueOnce({
      id: 1,
      word: "kekerasan",
      isActive: true,
    });
    mockDb.blockedWord.update.mockResolvedValueOnce({
      id: 1,
      word: "kekerasan",
      isActive: false,
    });

    const res = await request(app)
      .patch("/admin/blocked-words/1/toggle")
      .set("Authorization", `Bearer ${tokenAdmin}`);

    expect(res.status).toBe(200);
    expect(res.body.data.isActive).toBe(false);
  });

  it("validateCleanContent should block active restricted words", async () => {
    mockDb.blockedWord.findMany.mockResolvedValueOnce([{ word: "bunuh" }]);

    await expect(
      validateCleanContent("Jangan pernah bunuh karakter itu")
    ).rejects.toThrow(/restricted word/i);
  });
});


describe("Admin Report Moderation Actions", () => {
  it("DELETE /admin/reports/:id should dismiss a report", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({ role: "ADMIN" });
    mockDb.threadReport.findUnique.mockResolvedValueOnce({ id: 7 });
    mockDb.threadReport.delete.mockResolvedValueOnce({ id: 7 });

    const res = await request(app)
      .delete("/admin/reports/7")
      .set("Authorization", `Bearer ${tokenAdmin}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);
  });

  it("DELETE /admin/threads/:threadId should delete a reported thread", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({ role: "ADMIN" });
    mockDb.thread.findUnique.mockResolvedValueOnce({ id: 15 });
    mockDb.thread.delete.mockResolvedValueOnce({ id: 15 });

    const res = await request(app)
      .delete("/admin/threads/15")
      .set("Authorization", `Bearer ${tokenAdmin}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);
  });
});


describe("Poll Options Word Filter", () => {
  it("validateCleanContent should block restricted words in poll options array", async () => {
    mockDb.blockedWord.findMany.mockResolvedValueOnce([{ word: "bunuh" }]);

    await expect(
      validateCleanContent(["Pilih mana?", "Opsi aman", "Opsi bunuh"])
    ).rejects.toThrow(/restricted word/i);
  });
});

describe("Admin User Suspend & Permanent Ban API Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("PATCH /admin/users/:id/suspend should suspend a user for up to 5 years (1825 days)", async () => {
    mockDb.user.findUnique
      .mockResolvedValueOnce({ id: 3, role: "ADMIN", suspendedUntil: null })
      .mockResolvedValueOnce({ id: 1, username: "alice", email: "alice@example.com", role: "USER" });
    mockDb.user.update.mockResolvedValueOnce({
      id: 1,
      username: "alice",
      suspendedUntil: new Date(Date.now() + 1825 * 86400000),
    });

    const res = await request(app)
      .patch("/admin/users/1/suspend")
      .set("Authorization", `Bearer ${tokenAdmin}`)
      .send({ days: 1825 });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);
  });

  it("PATCH /admin/users/:id/suspend should reject durations over 1825 days", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({ id: 3, role: "ADMIN", suspendedUntil: null });

    const res = await request(app)
      .patch("/admin/users/1/suspend")
      .set("Authorization", `Bearer ${tokenAdmin}`)
      .send({ days: 2000 });

    expect(res.status).toBe(400);
  });

  it("DELETE /admin/users/:id/ban should record BannedEmail and soft-ban user", async () => {
    mockDb.user.findUnique
      .mockResolvedValueOnce({ id: 3, role: "ADMIN", suspendedUntil: null })
      .mockResolvedValueOnce({ id: 2, username: "bob", email: "Bob@Example.com", role: "USER" });
    mockDb.bannedEmail.upsert.mockResolvedValueOnce({ id: 1, email: "bob@example.com" });
    mockDb.user.update.mockResolvedValueOnce({ id: 2, status: "BANNED" });

    const res = await request(app)
      .delete("/admin/users/2/ban")
      .set("Authorization", `Bearer ${tokenAdmin}`)
      .send({ reason: "Spam" });

    expect(res.status).toBe(200);
    expect(mockDb.bannedEmail.upsert).toHaveBeenCalled();
    expect(mockDb.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 2 },
        data: expect.objectContaining({ status: "BANNED" }),
      })
    );
  });

  it("PATCH /admin/users/:id/role should promote USER to ADMIN", async () => {
    mockDb.user.findUnique
      .mockResolvedValueOnce({ id: 3, role: "ADMIN", suspendedUntil: null })
      .mockResolvedValueOnce({ id: 1 });
    mockDb.user.update.mockResolvedValueOnce({
      id: 1,
      username: "alice",
      role: "ADMIN",
      suspendedUntil: null,
    });

    const res = await request(app)
      .patch("/admin/users/1/role")
      .set("Authorization", `Bearer ${tokenAdmin}`)
      .send({ role: "ADMIN" });

    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe("ADMIN");
  });

  it("DELETE /admin/banned-emails/:id should unban an email", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({ id: 3, role: "ADMIN", suspendedUntil: null });
    mockDb.bannedEmail.findUnique.mockResolvedValueOnce({ id: 7, email: "bob@example.com" });
    mockDb.bannedEmail.delete.mockResolvedValueOnce({ id: 7, email: "bob@example.com" });

    const res = await request(app)
      .delete("/admin/banned-emails/7")
      .set("Authorization", `Bearer ${tokenAdmin}`);

    expect(res.status).toBe(200);
    expect(mockDb.bannedEmail.delete).toHaveBeenCalledWith({ where: { id: 7 } });
  });

  it("Suspended user token should be blocked with 403", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({
      id: 1,
      role: "USER",
      suspendedUntil: new Date(Date.now() + 86400000),
    });

    const res = await request(app)
      .get("/admin/users")
      .set("Authorization", `Bearer ${tokenUser}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/suspended/i);
  });

  it("GET /admin/users should filter by status and return pagination metadata", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({ id: 3, role: "ADMIN", suspendedUntil: null });
    mockDb.user.count.mockResolvedValueOnce(1);
    mockDb.user.findMany.mockResolvedValueOnce([
      { id: 1, username: "alice", fullname: "Alice", email: "a@test.com", role: "USER", suspendedUntil: null, suspendReason: null },
    ]);

    const res = await request(app)
      .get("/admin/users?status=active&page=1&limit=10")
      .set("Authorization", `Bearer ${tokenAdmin}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });
  });

  it("Suspended user with suspendReason should include reason in 403 message", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({
      id: 1,
      role: "USER",
      suspendedUntil: new Date(Date.now() + 86400000),
      suspendReason: "Spamming links",
    });

    const res = await request(app)
      .get("/admin/users")
      .set("Authorization", `Bearer ${tokenUser}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toContain("Spamming links");
  });
});

describe("Profile Word Filter", () => {
  it("updateProfile should block restricted words in bio, fullname, or username", async () => {
    mockDb.blockedWord.findMany.mockResolvedValueOnce([{ word: "kasar" }]);

    await expect(
      updateProfile(1, { bio: "Ini bio kasar", fullname: "Budi", username: "budi" })
    ).rejects.toThrow(/restricted word/i);

    mockDb.blockedWord.findMany.mockResolvedValueOnce([{ word: "kasar" }]);

    await expect(
      updateProfile(1, { fullname: "Nama kasar" })
    ).rejects.toThrow(/restricted word/i);
  });
});
