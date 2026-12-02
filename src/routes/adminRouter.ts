import { Router } from "express";
import authentication from "../middlewares/authentication";
import { requireAdmin } from "../middlewares/adminAuth";
import {
  createBlockedWord,
  getBlockedWords,
  getReports,
  removeBlockedWord,
  toggleBlockedWord,
} from "../controllers/admin";

const adminRouter = Router();

adminRouter.use("/admin", authentication, requireAdmin);

adminRouter.get("/admin/blocked-words", getBlockedWords);
adminRouter.post("/admin/blocked-words", createBlockedWord);
adminRouter.patch("/admin/blocked-words/:id/toggle", toggleBlockedWord);
adminRouter.delete("/admin/blocked-words/:id", removeBlockedWord);
adminRouter.get("/admin/reports", getReports);

export default adminRouter;
