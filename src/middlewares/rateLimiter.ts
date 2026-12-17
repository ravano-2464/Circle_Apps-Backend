import rateLimit from "express-rate-limit";

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: false,
    message:
      "Too many authentication attempts. Please try again after 15 minutes.",
  },
});

export const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: false,
    message:
      "Too many password reset requests. Please try again after 15 minutes.",
  },
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    req.path === "/" ||
    req.path.startsWith("/api/server-stats") ||
    req.path.startsWith("/favicon"),
  message: {
    status: false,
    message: "Too many requests. Please slow down.",
  },
});

export const linkPreviewLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: false,
    message: "Too many link preview requests. Please slow down.",
  },
});
