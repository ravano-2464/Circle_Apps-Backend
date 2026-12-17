import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import db from "../src/db";

const app = createApp();
const token = jwt.sign(
  { id: 1 },
  process.env.JWT_SECRET || "test-secret-key"
);

describe("Link Preview (Open Graph) API Tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(db.user, "findUnique").mockResolvedValue({
      id: 1,
      role: "USER",
      status: "ACTIVE",
      tokenVersion: 0,
      suspendedUntil: null,
      suspendReason: null,
    } as never);
  });

  it("GET /link-preview should return 401 when unauthenticated", async () => {
    const res = await request(app).get("/link-preview?url=https://example.com");
    expect(res.status).toBe(401);
  });

  it("GET /link-preview should return 400 when url is missing", async () => {
    const res = await request(app)
      .get("/link-preview")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it("GET /link-preview should block localhost / private IPs (SSRF protection)", async () => {
    const res = await request(app)
      .get("/link-preview?url=http://127.0.0.1:3000/secret")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/not allowed/i);
  });

  it("GET /link-preview should parse Open Graph metadata from HTML", async () => {
    const mockHtml = `
      <html>
        <head>
          <meta property="og:title" content="Circle Social App" />
          <meta property="og:description" content="Connect &amp; share threads" />
          <meta property="og:image" content="/banner.png" />
          <meta property="og:site_name" content="Circle" />
        </head>
      </html>
    `;

    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
      text: async () => mockHtml,
    } as Response);

    const res = await request(app)
      .get("/link-preview?url=https://example.com/post")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      url: "https://example.com/post",
      title: "Circle Social App",
      description: "Connect & share threads",
      image: "https://example.com/banner.png",
      siteName: "Circle",
    });
  });
});
