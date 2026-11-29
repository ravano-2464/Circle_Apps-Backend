import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

const { mockQueryRaw } = vi.hoisted(() => ({
  mockQueryRaw: vi.fn(),
}));

vi.mock("../src/db", () => ({
  default: {
    $queryRaw: mockQueryRaw,
    user: { count: vi.fn().mockResolvedValue(0) },
    thread: { count: vi.fn().mockResolvedValue(0) },
  },
}));

import { createApp } from "../src/app";

const app = createApp();

describe("Health Check Endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/v1/health should return 200 when PostgreSQL is reachable", async () => {
    mockQueryRaw.mockResolvedValueOnce([{ "?column?": 1 }]);

    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database.status).toBe("up");
    expect(typeof res.body.database.latencyMs).toBe("number");
    expect(typeof res.body.uptimeSeconds).toBe("number");
    expect(typeof res.body.memory.rssMB).toBe("number");
    expect(mockQueryRaw).toHaveBeenCalledTimes(1);
  });

  it("GET /api/v1/health should return 503 when PostgreSQL check fails", async () => {
    mockQueryRaw.mockRejectedValueOnce(new Error("Connection refused"));

    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(503);
    expect(res.body.status).toBe("error");
    expect(res.body.database.status).toBe("down");
  });
});
