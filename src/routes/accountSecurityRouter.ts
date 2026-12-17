import { Router } from "express";
import authentication from "../middlewares/authentication";
import { authLimiter, forgotPasswordLimiter } from "../middlewares/rateLimiter";
import {
  deactivateAccount,
  deleteAccount,
  disable2FA,
  enable2FA,
  exportMyData,
  getFollowRequests,
  getPrivacy,
  getSessions,
  resendVerification,
  respondFollowRequest,
  revokeAllSessions,
  revokeSession,
  setup2FA,
  updatePrivacy,
  verify2FALogin,
  verifyEmail,
} from "../controllers/accountSecurity";

const accountSecurityRouter = Router();

accountSecurityRouter.get("/auth/verify-email", verifyEmail);
accountSecurityRouter.post("/auth/verify-email", verifyEmail);
accountSecurityRouter.post(
  "/auth/resend-verification",
  authentication,
  forgotPasswordLimiter,
  resendVerification
);

accountSecurityRouter.post("/auth/2fa/setup", authentication, setup2FA);
accountSecurityRouter.post("/auth/2fa/enable", authentication, enable2FA);
accountSecurityRouter.post("/auth/2fa/disable", authentication, disable2FA);
accountSecurityRouter.post("/auth/2fa/verify-login", authLimiter, verify2FALogin);

accountSecurityRouter.get("/auth/sessions", authentication, getSessions);
accountSecurityRouter.post(
  "/auth/sessions/revoke-all",
  authentication,
  revokeAllSessions
);
accountSecurityRouter.delete(
  "/auth/sessions/:sessionId",
  authentication,
  revokeSession
);

accountSecurityRouter.get("/account/privacy", authentication, getPrivacy);
accountSecurityRouter.patch("/account/privacy", authentication, updatePrivacy);
accountSecurityRouter.get(
  "/account/follow-requests",
  authentication,
  getFollowRequests
);
accountSecurityRouter.post(
  "/account/follow-requests/:id/respond",
  authentication,
  respondFollowRequest
);
accountSecurityRouter.post(
  "/account/deactivate",
  authentication,
  deactivateAccount
);
accountSecurityRouter.post("/account/delete", authentication, deleteAccount);
accountSecurityRouter.get("/account/export", authentication, exportMyData);

export default accountSecurityRouter;
