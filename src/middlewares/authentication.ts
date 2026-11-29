import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { AuthMiddlewareData } from "../types/app";
import { getJwtSecret } from "../utils/jwtUtils";

const authentication = (req: Request, res: Response, next: NextFunction) => {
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

    res.locals.user = (decoded as AuthMiddlewareData).id;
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
