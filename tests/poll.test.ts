import request from "supertest";
import jwt from "jsonwebtoken";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  poll: {
    findUnique: vi.fn(),
  },
  pollVote: {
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

describe("Thread Poll API Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST /thread/poll/vote should return 401 when unauthenticated", async () => {
    const res = await request(app)
      .post("/thread/poll/vote")
      .send({ pollId: 1, optionId: 10 });
    expect(res.status).toBe(401);
  });

  it("POST /thread/poll/vote should return 400 when poll has ended", async () => {
    mockDb.poll.findUnique.mockResolvedValueOnce({
      id: 1,
      expiresAt: new Date(Date.now() - 60_000),
      options: [{ id: 10 }],
    });

    const res = await request(app)
      .post("/thread/poll/vote")
      .set("Authorization", `Bearer ${tokenUser1}`)
      .send({ pollId: 1, optionId: 10 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/ended/i);
  });

  it("POST /thread/poll/vote should return 400 when user already voted", async () => {
    mockDb.poll.findUnique.mockResolvedValueOnce({
      id: 1,
      expiresAt: new Date(Date.now() + 3600_000),
      options: [{ id: 10 }, { id: 11 }],
    });
    mockDb.pollVote.findUnique.mockResolvedValueOnce({ id: 99 });

    const res = await request(app)
      .post("/thread/poll/vote")
      .set("Authorization", `Bearer ${tokenUser1}`)
      .send({ pollId: 1, optionId: 10 });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/already voted/i);
  });

  it("POST /thread/poll/vote should record vote and return updated poll", async () => {
    mockDb.poll.findUnique
      .mockResolvedValueOnce({
        id: 1,
        expiresAt: new Date(Date.now() + 3600_000),
        options: [{ id: 10 }, { id: 11 }],
      })
      .mockResolvedValueOnce({
        id: 1,
        threadId: 5,
        expiresAt: new Date(Date.now() + 3600_000),
        options: [
          { id: 10, text: "Yes", _count: { votes: 1 } },
          { id: 11, text: "No", _count: { votes: 0 } },
        ],
        votes: [{ userId: 1, optionId: 10 }],
      });
    mockDb.pollVote.findUnique.mockResolvedValueOnce(null);
    mockDb.pollVote.create.mockResolvedValueOnce({ id: 1 });

    const res = await request(app)
      .post("/thread/poll/vote")
      .set("Authorization", `Bearer ${tokenUser1}`)
      .send({ pollId: 1, optionId: 10 });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);
    expect(res.body.data.options[0]._count.votes).toBe(1);
    expect(mockDb.pollVote.create).toHaveBeenCalledWith({
      data: { pollId: 1, optionId: 10, userId: 1 },
    });
  });
});
