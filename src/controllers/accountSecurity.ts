import { Request, Response } from "express";
import * as accountPrivacyService from "../services/accountPrivacy";
import * as emailVerificationService from "../services/emailVerification";
import * as sessionService from "../services/session";
import * as twoFactorService from "../services/twoFactor";

const getErrorStatus = (message: string) => {
  const lower = message.toLowerCase();
  if (lower.includes("not found")) return 404;
  if (
    lower.includes("incorrect") ||
    lower.includes("invalid") ||
    lower.includes("required") ||
    lower.includes("expired") ||
    lower.includes("already") ||
    lower.includes("not enabled") ||
    lower.includes("not active") ||
    lower.includes("not been initiated")
  ) {
    return 400;
  }
  return 500;
};

export const verifyEmail = async (req: Request, res: Response) => {
  try {
    const token = String(req.query.token || req.body?.token || "");
    const result = await emailVerificationService.verifyEmailToken(token);
    res.json({
      status: true,
      message: "Email verified successfully",
      data: result,
    });
  } catch (error) {
    const err = error as Error;
    res
      .status(getErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const resendVerification = async (_req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    await emailVerificationService.resendVerificationEmail(userId);
    res.json({
      status: true,
      message: "Verification email sent",
    });
  } catch (error) {
    const err = error as Error;
    res
      .status(getErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const setup2FA = async (_req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const data = await twoFactorService.setupTwoFactor(userId);
    res.json({ status: true, message: "2FA setup initialized", data });
  } catch (error) {
    const err = error as Error;
    res
      .status(getErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const enable2FA = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const data = await twoFactorService.verifyAndEnableTwoFactor(
      userId,
      String(req.body?.code || "")
    );
    res.json({
      status: true,
      message: "Two-factor authentication enabled",
      data,
    });
  } catch (error) {
    const err = error as Error;
    res
      .status(getErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const disable2FA = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const data = await twoFactorService.disableTwoFactor(
      userId,
      String(req.body?.password || ""),
      String(req.body?.code || "")
    );
    res.json({
      status: true,
      message: "Two-factor authentication disabled",
      data,
    });
  } catch (error) {
    const err = error as Error;
    res
      .status(getErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const verify2FALogin = async (req: Request, res: Response) => {
  try {
    const token = await twoFactorService.verifyTwoFactorLoginChallenge(
      String(req.body?.challengeToken || ""),
      String(req.body?.code || ""),
      {
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip,
      }
    );
    res.json({ status: true, message: "success", data: token });
  } catch (error) {
    const err = error as Error;
    res
      .status(getErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const getSessions = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const rawToken = req.headers.authorization?.split(" ")[1];
    const currentHash = rawToken
      ? sessionService.hashSessionToken(rawToken)
      : undefined;
    const sessions = await sessionService.listUserSessions(userId, currentHash);
    res.json({ status: true, message: "success", data: sessions });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const revokeSession = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    await sessionService.revokeUserSession(userId, req.params.sessionId);
    res.json({ status: true, message: "Session revoked" });
  } catch (error) {
    const err = error as Error;
    res
      .status(getErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const revokeAllSessions = async (_req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    await sessionService.revokeAllUserSessions(userId);
    res.json({ status: true, message: "Logged out from all devices" });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const getPrivacy = async (_req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const settings = await accountPrivacyService.getPrivacySettings(userId);
    res.json({ status: true, message: "success", data: settings });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const updatePrivacy = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const updated = await accountPrivacyService.updatePrivacySettings(
      userId,
      req.body
    );
    res.json({
      status: true,
      message: "Privacy settings updated",
      data: updated,
    });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const getFollowRequests = async (_req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const requests = await accountPrivacyService.listPendingFollowRequests(userId);
    res.json({ status: true, message: "success", data: requests });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const respondFollowRequest = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const requestId = Number(req.params.id);
    const action = req.body?.action === "REJECT" ? "REJECT" : "ACCEPT";
    const result = await accountPrivacyService.respondToFollowRequest(
      userId,
      requestId,
      action
    );
    res.json({
      status: true,
      message: action === "ACCEPT" ? "Follow request accepted" : "Follow request rejected",
      data: result,
    });
  } catch (error) {
    const err = error as Error;
    res
      .status(getErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const deactivateAccount = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    await accountPrivacyService.deactivateSelfAccount(
      userId,
      String(req.body?.password || ""),
      req.body?.totpCode ? String(req.body.totpCode) : undefined
    );
    res.json({ status: true, message: "Account deactivated" });
  } catch (error) {
    const err = error as Error;
    res
      .status(getErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const deleteAccount = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    await accountPrivacyService.deleteSelfAccount(
      userId,
      String(req.body?.password || ""),
      req.body?.totpCode ? String(req.body.totpCode) : undefined
    );
    res.json({ status: true, message: "Account deleted" });
  } catch (error) {
    const err = error as Error;
    res
      .status(getErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const exportMyData = async (_req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const payload = await accountPrivacyService.exportUserData(userId);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="circle-data-export-${userId}.json"`
    );
    res.json({ status: true, data: payload });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};
