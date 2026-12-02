import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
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
