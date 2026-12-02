import request from "supertest";
import jwt from "jsonwebtoken";
import * as bcrypt from "bcrypt";
import { beforeAll, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  user: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  profile: {
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock("../src/db", () => ({
  default: mockDb,
}));

import { createApp } from "../src/app";

const app = createApp();

beforeAll(() => {
  process.env.JWT_SECRET = "test-jwt-secret";
});

describe("Auth API Integration Tests", () => {
  describe("POST /register", () => {
    it("should return 400 when validation fails", async () => {
      const res = await request(app).post("/register").send({
        username: "rav",
        email: "invalid-email",
      });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe(false);
    });

    it("should return 409 when username or email already exists", async () => {
      mockDb.user.findFirst.mockResolvedValueOnce({ id: 1, username: "ravano" });

      const res = await request(app).post("/register").send({
        fullname: "Ravano Akbar",
        username: "ravano",
        email: "ravano@example.com",
        password: "Password123!",
      });

      expect(res.status).toBe(409);
      expect(res.body.message).toBe("Username or Email has already exist");
    });

    it("should return 201 and create user + profile on valid payload", async () => {
      mockDb.user.findFirst.mockResolvedValueOnce(null);
      mockDb.user.create.mockResolvedValueOnce({
        id: 10,
        username: "ravano",
        email: "ravano@example.com",
      });
      mockDb.profile.create.mockResolvedValueOnce({ id: 10, userId: 10 });

      const res = await request(app).post("/register").send({
        fullname: "Ravano Akbar",
        username: "ravano",
        email: "ravano@example.com",
        password: "Password123!",
      });

      expect(res.status).toBe(201);
      expect(res.body.status).toBe(true);
      expect(mockDb.user.create).toHaveBeenCalledTimes(1);
      expect(mockDb.profile.create).toHaveBeenCalledWith({
        data: { userId: 10 },
      });
    });
  });

  describe("POST /login", () => {
    it("should return 400 when username or password is missing", async () => {
      const res = await request(app).post("/login").send({ username: "" });

      expect(res.status).toBe(400);
      expect(res.body.status).toBe(false);
    });

    it("should return 401 when credentials are invalid", async () => {
      mockDb.user.findFirst.mockResolvedValueOnce(null);

      const res = await request(app).post("/login").send({
        username: "unknown",
        password: "wrong",
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe("User or password is not valid");
    });

    it("should return 200 and a valid JWT token when credentials match", async () => {
      const hashedPassword = await bcrypt.hash("Secret123!", 10);
      mockDb.user.findFirst.mockResolvedValueOnce({
        id: 5,
        username: "ravano",
        password: hashedPassword,
      });

      const res = await request(app).post("/login").send({
        username: "ravano",
        password: "Secret123!",
      });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(true);
      expect(typeof res.body.data).toBe("string");

      const decoded = jwt.verify(res.body.data, "test-jwt-secret") as {
        id: number;
      };
      expect(decoded.id).toBe(5);
    });
  });

  describe("GET /auth/check", () => {
    it("should return 401 when Authorization header is missing or invalid", async () => {
      const resNoToken = await request(app).get("/auth/check");
      expect(resNoToken.status).toBe(401);

      const resBadToken = await request(app)
        .get("/auth/check")
        .set("Authorization", "Bearer invalid.jwt.token");
      expect(resBadToken.status).toBe(401);
    });

    it("should return 200 when a valid JWT token is provided", async () => {
      const token = jwt.sign({ id: 5 }, "test-jwt-secret", { expiresIn: "1h" });
      mockDb.user.findFirst.mockResolvedValueOnce({ id: 5, username: "ravano" });

      const res = await request(app)
        .get("/auth/check")
        .set("Authorization", `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(true);
    });
  });

  describe("PATCH /auth/change-password", () => {
    it("should return 400 when current password is incorrect", async () => {
      const token = jwt.sign({ id: 5 }, "test-jwt-secret", { expiresIn: "1h" });
      const hashedPassword = await bcrypt.hash("oldpass123", 10);
      mockDb.user.findUnique
        .mockResolvedValueOnce({ id: 5, role: "USER", suspendedUntil: null })
        .mockResolvedValueOnce({ id: 5, password: hashedPassword });

      const res = await request(app)
        .patch("/auth/change-password")
        .set("Authorization", `Bearer ${token}`)
        .send({ currentPassword: "wrongpassword", newPassword: "newpass123" });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/incorrect/i);
    });

    it("should return 200 and update password when current password matches", async () => {
      const token = jwt.sign({ id: 5 }, "test-jwt-secret", { expiresIn: "1h" });
      const hashedPassword = await bcrypt.hash("oldpass123", 10);
      mockDb.user.findUnique
        .mockResolvedValueOnce({ id: 5, role: "USER", suspendedUntil: null })
        .mockResolvedValueOnce({ id: 5, password: hashedPassword });
      mockDb.user.update.mockResolvedValueOnce({ id: 5 });

      const res = await request(app)
        .patch("/auth/change-password")
        .set("Authorization", `Bearer ${token}`)
        .send({ currentPassword: "oldpass123", newPassword: "newpass123" });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(true);
      expect(mockDb.user.update).toHaveBeenCalledTimes(1);
    });
  });
});
