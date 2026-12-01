import { NextFunction, Request, Response } from "express";
import multer from "multer";

interface HttpError extends Error {
  statusCode?: number;
  type?: string;
}

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({
    status: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
};

export const globalErrorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  const isProd = process.env.NODE_ENV === "production";

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        status: false,
        message: "File size exceeds the 4 MB limit",
      });
    }
    return res.status(400).json({
      status: false,
      message: err.message || "File upload error",
    });
  }

  if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as { status?: number }).status === 400
  ) {
    return res.status(400).json({
      status: false,
      message: "Invalid JSON payload",
    });
  }

  const errorObj = err as HttpError;
  const statusCode =
    typeof errorObj?.statusCode === "number" && errorObj.statusCode >= 400
      ? errorObj.statusCode
      : 500;

  if (!isProd) {
    console.error("Unhandled error:", err);
  } else if (statusCode >= 500) {
    console.error("Unhandled server error:", errorObj?.message || "Unknown");
  }

  const message =
    isProd && statusCode >= 500
      ? "Internal server error"
      : errorObj?.message || "Internal server error";

  return res.status(statusCode).json({
    status: false,
    message,
  });
};
