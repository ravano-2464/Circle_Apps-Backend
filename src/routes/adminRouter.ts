import { Router } from "express";
import authentication from "../middlewares/authentication";
import { requireAdmin } from "../middlewares/adminAuth";
import {
  createBlockedWord,
  dismissReport,
  getBlockedWords,
  getReports,
  removeBlockedWord,
  removeReportedThread,
  toggleBlockedWord,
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

export default adminRouter;
