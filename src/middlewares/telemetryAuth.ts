import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import db from "../db";
import { AuthMiddlewareData } from "../types/app";
import { getJwtSecret } from "../utils/jwtUtils";

export const requireTelemetryAccess = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const telemetrySecret = process.env.TELEMETRY_TOKEN?.trim();
    const providedTelemetryToken =
      (typeof req.headers["x-telemetry-token"] === "string"
        ? req.headers["x-telemetry-token"]
        : undefined) ||
      (typeof req.query.telemetryToken === "string"
        ? req.query.telemetryToken
        : undefined);

    if (telemetrySecret && providedTelemetryToken === telemetrySecret) {
      return next();
    }

    const authHeader = req.headers.authorization;
    const queryToken =
      typeof req.query.token === "string" ? req.query.token : undefined;
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : queryToken;

    if (!token) {
      return res.status(401).json({ status: false, message: "Unauthorized" });
    }

    const decoded = jwt.verify(token, getJwtSecret()) as AuthMiddlewareData;
    const userId = Number(decoded?.id);
    if (!userId || Number.isNaN(userId)) {
      return res.status(401).json({ status: false, message: "Unauthorized" });
    }

    if (typeof db?.user?.findUnique === "function") {
      const user = await db.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true, suspendedUntil: true },
      });

      if (!user || user.role !== "ADMIN") {
        return res
          .status(403)
          .json({ status: false, message: "Admin access required" });
      }

      if (user.suspendedUntil && user.suspendedUntil > new Date()) {
        return res
          .status(403)
          .json({ status: false, message: "Account is suspended" });
      }
    }

    return next();
  } catch {
    return res.status(401).json({ status: false, message: "Unauthorized" });
  }
};
