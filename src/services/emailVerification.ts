import crypto from "crypto";
import db from "../db";
import { sendVerificationEmail } from "./email";

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

export const hashVerificationToken = (rawToken: string): string =>
  crypto.createHash("sha256").update(rawToken).digest("hex");

export const issueEmailVerification = async (
  userId: number,
  email: string
): Promise<void> => {
  if (typeof db?.user?.update !== "function") return;

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashVerificationToken(rawToken);
  const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);

  await db.user.update({
    where: { id: userId },
    data: {
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: expiresAt,
    },
  });

  if (process.env.NODE_ENV !== "test") {
    void sendVerificationEmail(email, rawToken).catch((err) => {
      console.warn("Could not send verification email:", (err as Error).message);
    });
  }
};

export const verifyEmailToken = async (rawToken: string) => {
  const trimmed = (rawToken || "").trim();
  if (!trimmed) {
    throw new Error("Verification token is required");
  }

  const tokenHash = hashVerificationToken(trimmed);
  const user = await db.user.findFirst({
    where: {
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { gt: new Date() },
      status: { not: "BANNED" },
    },
    select: { id: true, email: true },
  });

  if (!user) {
    throw new Error("Invalid or expired verification token");
  }

  await db.user.update({
    where: { id: user.id },
    data: {
      emailVerifiedAt: new Date(),
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
    },
  });

  return { verified: true, email: user.email };
};

export const resendVerificationEmail = async (userId: number) => {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, emailVerifiedAt: true },
  });

  if (!user) {
    throw new Error("User not found");
  }
  if (user.emailVerifiedAt) {
    throw new Error("Email is already verified");
  }

  await issueEmailVerification(user.id, user.email);
  return { sent: true };
};
