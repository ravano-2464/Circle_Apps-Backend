import { NextFunction, Request, Response } from "express";
import db from "../db";

export const requireAdmin = async (
  _req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = Number(res.locals.user);
    if (!userId) {
      return res.status(401).json({ status: false, message: "Unauthorized" });
    }

    let role = res.locals.userRole as string | undefined;
    if (!role) {
      const user = await db.user.findUnique({
        where: { id: userId },
        select: { role: true },
      });
      role = user?.role;
    }

    if (role !== "ADMIN") {
      return res.status(403).json({
        status: false,
        message: "Admin access required",
      });
    }

    next();
  } catch (error) {
    next(error);
  }
};
