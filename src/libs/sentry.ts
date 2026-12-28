import * as Sentry from "@sentry/node";
import type { Express } from "express";
import { structuredLog } from "./logger";

let initialized = false;

export const initSentryIfConfigured = () => {
  if (initialized) return true;
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn || process.env.NODE_ENV === "test") return false;

  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || "development",
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    integrations: [Sentry.expressIntegration()],
  });
  initialized = true;
  structuredLog("info", "Sentry error tracking initialized");
  return true;
};

export const setupSentryExpressErrorHandler = (app: Express) => {
  if (initialized) {
    Sentry.setupExpressErrorHandler(app);
  }
};

export const captureErrorWithSentry = (error: unknown) => {
  if (initialized) {
    Sentry.captureException(error);
  }
};
