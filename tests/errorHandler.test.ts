import express from "express";
import multer from "multer";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { globalErrorHandler } from "../src/middlewares/errorHandler";

const app = createApp();

describe("Global Error & 404 Handler Tests", () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    vi.restoreAllMocks();
  });

  it("should return 404 JSON for unknown routes", async () => {
    const res = await request(app).get("/api/v1/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.body.status).toBe(false);
    expect(res.body.message).toContain("/api/v1/does-not-exist");
  });

  it("should return 400 JSON for malformed JSON payload", async () => {
    const res = await request(app)
      .post("/login")
      .set("Content-Type", "application/json")
      .send("{invalid-json");

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      status: false,
      message: "Invalid JSON payload",
    });
  });

  it("should return 413 JSON for Multer LIMIT_FILE_SIZE", async () => {
    const testApp = express();
    testApp.get("/upload-err", (_req, _res, next) => {
      next(new multer.MulterError("LIMIT_FILE_SIZE"));
    });
    testApp.use(globalErrorHandler);

    const res = await request(testApp).get("/upload-err");
    expect(res.status).toBe(413);
    expect(res.body).toEqual({
      status: false,
      message: "File size exceeds the 4 MB limit",
    });
  });

  it("should hide internal error details and stack traces in production", async () => {
    process.env.NODE_ENV = "production";
    vi.spyOn(console, "error").mockImplementation(() => {});

    const testApp = express();
    testApp.get("/boom", () => {
      throw new Error("Sensitive DB connection string leak");
    });
    testApp.use(globalErrorHandler);

    const res = await request(testApp).get("/boom");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      status: false,
      message: "Internal server error",
    });
    expect(res.body.stack).toBeUndefined();
  });
});
