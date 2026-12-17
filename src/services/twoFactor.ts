import * as bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import db from "../db";
import { getJwtSecret } from "../utils/jwtUtils";
import {
  buildOtpAuthUri,
  decryptTotpSecret,
  encryptTotpSecret,
  generateBackupCodes,
  generateQrCodeDataUrl,
  generateTotpSecret,
  hashRecoveryCode,
  verifyTotpCode,
} from "../utils/totp";
import { createUserSession } from "./session";

export const setupTwoFactor = async (userId: number) => {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, twoFactorEnabled: true },
  });

  if (!user) {
    throw new Error("User not found");
  }

  const secret = generateTotpSecret();
  const encrypted = encryptTotpSecret(secret);
  await db.user.update({
    where: { id: userId },
    data: { twoFactorSecretEncrypted: encrypted },
  });

  const otpAuthUri = buildOtpAuthUri(user.email, secret);
  const qrCodeDataUrl = await generateQrCodeDataUrl(otpAuthUri);

  return { secret, otpAuthUri, qrCodeDataUrl };
};

export const verifyAndEnableTwoFactor = async (
  userId: number,
  code: string
) => {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      twoFactorSecretEncrypted: true,
    },
  });

  if (!user || !user.twoFactorSecretEncrypted) {
    throw new Error("2FA setup has not been initiated");
  }

  const secret = decryptTotpSecret(user.twoFactorSecretEncrypted);
  if (!verifyTotpCode(secret, code)) {
    throw new Error("Invalid 2FA verification code");
  }

  const { plainCodes, hashedCodes } = generateBackupCodes(8);

  await db.user.update({
    where: { id: userId },
    data: {
      twoFactorEnabled: true,
      twoFactorBackupCodes: hashedCodes,
    },
  });

  return { enabled: true, backupCodes: plainCodes };
};

export const disableTwoFactor = async (
  userId: number,
  password: string,
  code: string
) => {
  if (!password || !code) {
    throw new Error("Password and 2FA code are required");
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      password: true,
      twoFactorEnabled: true,
      twoFactorSecretEncrypted: true,
      twoFactorBackupCodes: true,
    },
  });

  if (!user || !user.twoFactorEnabled) {
    throw new Error("2FA is not enabled");
  }

  const match = await bcrypt.compare(password, user.password);
  if (!match) {
    throw new Error("Current password is incorrect");
  }

  const secret = user.twoFactorSecretEncrypted
    ? decryptTotpSecret(user.twoFactorSecretEncrypted)
    : "";
  const totpValid = secret ? verifyTotpCode(secret, code) : false;
  const codeHash = hashRecoveryCode(code);
  const backupValid = user.twoFactorBackupCodes.includes(codeHash);

  if (!totpValid && !backupValid) {
    throw new Error("Invalid 2FA verification code");
  }

  await db.user.update({
    where: { id: userId },
    data: {
      twoFactorEnabled: false,
      twoFactorSecretEncrypted: null,
      twoFactorBackupCodes: [],
    },
  });

  return { enabled: false };
};

export const verifyTwoFactorLoginChallenge = async (
  challengeToken: string,
  code: string,
  meta?: { userAgent?: string; ipAddress?: string }
) => {
  if (!challengeToken || !code) {
    throw new Error("Challenge token and verification code are required");
  }

  let decoded: { id: number; purpose?: string };
  try {
    decoded = jwt.verify(challengeToken, getJwtSecret()) as {
      id: number;
      purpose?: string;
    };
  } catch {
    throw new Error("Invalid or expired 2FA challenge");
  }

  if (decoded.purpose !== "2fa_challenge" || !decoded.id) {
    throw new Error("Invalid 2FA challenge token");
  }

  const user = await db.user.findUnique({
    where: { id: Number(decoded.id) },
    select: {
      id: true,
      tokenVersion: true,
      status: true,
      twoFactorEnabled: true,
      twoFactorSecretEncrypted: true,
      twoFactorBackupCodes: true,
    },
  });

  if (!user || user.status === "BANNED" || !user.twoFactorEnabled) {
    throw new Error("2FA is not active for this account");
  }

  const secret = user.twoFactorSecretEncrypted
    ? decryptTotpSecret(user.twoFactorSecretEncrypted)
    : "";
  const totpValid = secret ? verifyTotpCode(secret, code) : false;

  if (!totpValid) {
    const codeHash = hashRecoveryCode(code);
    const idx = user.twoFactorBackupCodes.indexOf(codeHash);
    if (idx === -1) {
      throw new Error("Invalid 2FA verification code");
    }
    const remaining = user.twoFactorBackupCodes.filter((_, i) => i !== idx);
    await db.user.update({
      where: { id: user.id },
      data: { twoFactorBackupCodes: remaining },
    });
  }

  const fullToken = jwt.sign(
    { id: user.id, tokenVersion: user.tokenVersion ?? 0 },
    getJwtSecret(),
    { expiresIn: "1d" }
  );

  await createUserSession({
    userId: user.id,
    token: fullToken,
    userAgent: meta?.userAgent,
    ipAddress: meta?.ipAddress,
  });

  return fullToken;
};
