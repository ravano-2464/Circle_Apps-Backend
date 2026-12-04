import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
  },
  pushSubscription: {
    upsert: vi.fn(),
    deleteMany: vi.fn(),
    findMany: vi.fn(),
  },
}));

vi.mock("../src/db", () => ({
  default: mockDb,
}));

import { createApp } from "../src/app";

const app = createApp();
let token: string;

beforeAll(() => {
  process.env.JWT_SECRET = "test-jwt-secret";
  token = jwt.sign({ id: 1 }, "test-jwt-secret", { expiresIn: "1h" });
});

describe("Web Push Notification API Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /push/vapid-public-key should return a VAPID public key", async () => {
    const res = await request(app).get("/push/vapid-public-key");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);
    expect(typeof res.body.publicKey).toBe("string");
    expect(res.body.publicKey.length).toBeGreaterThan(20);
  });

  it("POST /push/subscribe should save subscription", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({
      id: 1,
      role: "USER",
      suspendedUntil: null,
    });
    mockDb.pushSubscription.upsert.mockResolvedValueOnce({
      id: 1,
      userId: 1,
      endpoint: "https://push.example.com/sub/123",
    });

    const res = await request(app)
      .post("/push/subscribe")
      .set("Authorization", `Bearer ${token}`)
      .send({
        endpoint: "https://push.example.com/sub/123",
        keys: { p256dh: "p256dh-key", auth: "auth-key" },
      });

    expect(res.status).toBe(201);
    expect(mockDb.pushSubscription.upsert).toHaveBeenCalledTimes(1);
  });

  it("DELETE /push/unsubscribe should remove subscription", async () => {
    mockDb.user.findUnique.mockResolvedValueOnce({
      id: 1,
      role: "USER",
      suspendedUntil: null,
    });
    mockDb.pushSubscription.deleteMany.mockResolvedValueOnce({ count: 1 });

    const res = await request(app)
      .delete("/push/unsubscribe")
      .set("Authorization", `Bearer ${token}`)
      .send({ endpoint: "https://push.example.com/sub/123" });

    expect(res.status).toBe(200);
    expect(mockDb.pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: { userId: 1, endpoint: "https://push.example.com/sub/123" },
    });
  });
});
