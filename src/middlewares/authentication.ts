import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import db from "../db";
import { AuthMiddlewareData } from "../types/app";
import { getJwtSecret } from "../utils/jwtUtils";

const authentication = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authorization = req.headers.authorization;
    const token = authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({ status: false, message: "Unauthorized" });
    }

    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret);

    if (!decoded) {
      return res.status(401).json({ status: false, message: "Unauthorized" });
    }

    const rawUserId = (decoded as AuthMiddlewareData).id;
    const userId = Number(rawUserId);

    if (typeof db?.user?.findUnique === "function" && !Number.isNaN(userId)) {
      const user = await db.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          role: true,
          status: true,
          tokenVersion: true,
          suspendedUntil: true,
          suspendReason: true,
        },
      });

      if (user === null) {
        return res
          .status(401)
          .json({ status: false, message: "Account no longer exists" });
      }

      if (user?.status === "BANNED") {
        return res
          .status(403)
          .json({ status: false, message: "This account has been permanently banned" });
      }

      const tokenVersion = (decoded as AuthMiddlewareData).tokenVersion;
      if (
        tokenVersion !== undefined &&
        user?.tokenVersion !== undefined &&
        tokenVersion !== user.tokenVersion
      ) {
        return res
          .status(401)
          .json({ status: false, message: "Session expired. Please login again." });
      }

      if (user?.suspendedUntil && user.suspendedUntil > new Date()) {
        const reasonSuffix = user.suspendReason
          ? ` (Reason: ${user.suspendReason})`
          : "";
        return res.status(403).json({
          status: false,
          message: `Your account is suspended until ${user.suspendedUntil.toISOString()}${reasonSuffix}`,
        });
      }

      if (user?.role) {
        res.locals.userRole = user.role;
      }
    }

    res.locals.user = rawUserId;
    res.locals.loginSession = decoded;

    next();
  } catch (error) {
    const err = error as Error;

    if (err.message === "JWT_SECRET is not configured") {
      console.error(err);
      return res.status(500).json({
        status: false,
        message: err.message,
      });
    }

    return res.status(401).json({
      status: false,
      message: err.message || "Unauthorized",
    });
  }
};

export default authentication;
