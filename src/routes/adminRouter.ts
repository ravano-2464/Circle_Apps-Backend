import { Router } from "express";
import authentication from "../middlewares/authentication";
import { requireAdmin } from "../middlewares/adminAuth";
import {
  banUserAccount,
  changeUserRole,
  createBlockedWord,
  dismissReport,
  getAdminAppeals,
  getAdminUsers,
  getAnalytics,
  resolveAdminAppeal,
  updateReportStatus,
  getAuditLogs,
  getBannedEmails,
  getBlockedWords,
  getReports,
  removeBannedEmail,
  removeBlockedWord,
  removeReportedThread,
  suspendUserAccount,
  toggleBlockedWord,
  unsuspendUserAccount,
} from "../controllers/admin";

const adminRouter = Router();

adminRouter.use("/admin", authentication, requireAdmin);

adminRouter.get("/admin/blocked-words", getBlockedWords);
adminRouter.post("/admin/blocked-words", createBlockedWord);
adminRouter.patch("/admin/blocked-words/:id/toggle", toggleBlockedWord);
adminRouter.delete("/admin/blocked-words/:id", removeBlockedWord);
adminRouter.get("/admin/reports", getReports);
adminRouter.delete("/admin/reports/:id", dismissReport);
adminRouter.delete("/admin/threads/:threadId", removeReportedThread);
adminRouter.get("/admin/users", getAdminUsers);
adminRouter.patch("/admin/users/:id/suspend", suspendUserAccount);
adminRouter.patch("/admin/users/:id/unsuspend", unsuspendUserAccount);
adminRouter.delete("/admin/users/:id/ban", banUserAccount);
adminRouter.patch("/admin/users/:id/role", changeUserRole);
adminRouter.get("/admin/banned-emails", getBannedEmails);
adminRouter.delete("/admin/banned-emails/:id", removeBannedEmail);

adminRouter.patch("/admin/reports/:id/status", updateReportStatus);
adminRouter.get("/admin/appeals", getAdminAppeals);
adminRouter.patch("/admin/appeals/:id", resolveAdminAppeal);
adminRouter.get("/admin/analytics", getAnalytics);
adminRouter.get("/admin/audit-logs", getAuditLogs);

export default adminRouter;
