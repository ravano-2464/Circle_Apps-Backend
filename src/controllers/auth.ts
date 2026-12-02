import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import * as bcrypt from "bcrypt";
import db from "../db";
import { sendResetPasswordEmail } from "../services/email";
import { getJwtSecret, hashPassword, verifyToken } from "../utils/jwtUtils";

interface IResetTokenPayload extends jwt.JwtPayload {
  email: string;
}

export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ status: false, message: "Email is required" });
    }

    const user = await db.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(404).json({ status: false, message: "Email not registered" });
    }

    const token = jwt.sign({ email: user.email }, getJwtSecret(), {
      expiresIn: "15m",
    });

    await sendResetPasswordEmail(user.email, token);
    return res.status(200).json({
      status: true,
      message: "Reset password instructions sent to email",
    });
  } catch (error) {
    const err = error as Error;
    console.log(err);
    return res.status(500).json({ status: false, message: err.message });
  }
};

export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        status: false,
        message: "Token and newPassword are required",
      });
    }

    const decoded = verifyToken(token) as IResetTokenPayload;
    if (!decoded?.email) {
      return res.status(400).json({ status: false, message: "Invalid token" });
    }

    const user = await db.user.findUnique({
      where: { email: decoded.email },
    });

    if (!user) {
      return res.status(404).json({ status: false, message: "User not found" });
    }

    const hashedPassword = hashPassword(newPassword);
    await db.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    return res.status(200).json({
      status: true,
      message: "Password reset successfully",
    });
  } catch (error) {
    return res.status(400).json({
      status: false,
      message: "Invalid or expired token",
    });
  }
};


export const changePassword = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        status: false,
        message: "currentPassword and newPassword are required",
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        status: false,
        message: "New password must be at least 6 characters",
      });
    }

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, password: true },
    });

    if (!user) {
      return res.status(404).json({ status: false, message: "User not found" });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        status: false,
        message: "Current password is incorrect",
      });
    }

    const hashedPassword = await hashPassword(newPassword);
    await db.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    return res.status(200).json({
      status: true,
      message: "Password updated successfully",
    });
  } catch (error) {
    const err = error as Error;
    return res.status(500).json({ status: false, message: err.message });
  }
};
