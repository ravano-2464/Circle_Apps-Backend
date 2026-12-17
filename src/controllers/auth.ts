import crypto from "crypto";
import { Request, Response } from "express";
import * as bcrypt from "bcrypt";
import db from "../db";
import { sendResetPasswordEmail } from "../services/email";
import { hashPassword } from "../utils/jwtUtils";
import { disconnectUserSockets } from "../libs/socket";

const hashResetToken = (rawToken: string): string =>
  crypto.createHash("sha256").update(rawToken).digest("hex");

export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ status: false, message: "Email is required" });
    }

    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, email: true, status: true },
    });

    if (!user) {
      return res.status(404).json({ status: false, message: "Email not registered" });
    }

    if (user.status === "BANNED") {
      return res.status(403).json({
        status: false,
        message: "This account has been permanently banned",
      });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const resetTokenHash = hashResetToken(rawToken);
    const resetTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await db.user.update({
      where: { id: user.id },
      data: { resetTokenHash, resetTokenExpiresAt },
    });

    await sendResetPasswordEmail(user.email, rawToken);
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

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        status: false,
        message: "New password must be at least 6 characters",
      });
    }

    const tokenHash = hashResetToken(String(token));
    const user = await db.user.findFirst({
      where: {
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { gt: new Date() },
        status: "ACTIVE",
      },
      select: { id: true },
    });

    if (!user) {
      return res.status(400).json({
        status: false,
        message: "Invalid or expired token",
      });
    }

    const hashedPassword = hashPassword(newPassword);
    await db.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        tokenVersion: { increment: 1 },
      },
    });
    disconnectUserSockets(user.id);

    return res.status(200).json({
      status: true,
      message: "Password reset successfully",
    });
  } catch {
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

    const hashedPassword = hashPassword(newPassword);
    await db.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        tokenVersion: { increment: 1 },
      },
    });
    disconnectUserSockets(userId);

    return res.status(200).json({
      status: true,
      message: "Password updated successfully",
    });
  } catch (error) {
    const err = error as Error;
    return res.status(500).json({ status: false, message: err.message });
  }
};
