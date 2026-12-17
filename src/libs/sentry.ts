import { structuredLog } from "./logger";

let sentryClient: { captureException?: (err: unknown) => void } | null = null;

export const initSentryIfConfigured = () => {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return false;

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Sentry = require("@sentry/node");
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV || "development",
      tracesSampleRate: 0.1,
    });
    sentryClient = Sentry;
    structuredLog("info", "Sentry error tracking initialized");
    return true;
  } catch (err) {
    structuredLog("warn", "SENTRY_DSN set but @sentry/node not installed", {
      error: (err as Error).message,
    });
    return false;
  }
};

export const captureErrorWithSentry = (error: unknown) => {
  if (sentryClient?.captureException) {
    sentryClient.captureException(error);
  }
};
