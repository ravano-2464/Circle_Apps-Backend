import crypto from "crypto";
import { NextFunction, Request, Response } from "express";

const SENSITIVE_KEYS = new Set([
  "password",
  "currentpassword",
  "newpassword",
  "token",
  "authorization",
  "cookie",
  "secret",
  "totpcode",
]);

export const redactSensitiveFields = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(redactSensitiveFields);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEYS.has(k.toLowerCase())
        ? "[REDACTED]"
        : redactSensitiveFields(v);
    }
    return out;
  }
  return value;
};

export const structuredLog = (
  level: "info" | "warn" | "error",
  message: string,
  meta?: Record<string, unknown>
) => {
  if (process.env.NODE_ENV === "test") return;
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta ? (redactSensitiveFields(meta) as Record<string, unknown>) : {}),
  };
  const line = JSON.stringify(payload);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
};

export const requestIdMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const incoming = req.headers["x-request-id"];
  const requestId =
    typeof incoming === "string" && incoming.trim()
      ? incoming.trim()
      : crypto.randomUUID();
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
};
