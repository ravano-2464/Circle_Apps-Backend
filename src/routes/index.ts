import { Router } from "express";
import authRouter from "./authRouter";
import userRouter from "./userRouter";
import profileRouter from "./profileRouter";
import threadRouter from "./threadRouter";
import likeRouter from "./likeRouter";
import followRouter from "./followRouter";
import notificationRouter from "./notificationRouter";
import bookmarkRouter from "./bookmarkRouter";
import messageRouter from "./messageRouter";
import moderationRouter from "./moderationRouter";
import adminRouter from "./adminRouter";
import accountSecurityRouter from "./accountSecurityRouter";
import { getLinkPreview } from "../controllers/linkPreview";
import authentication, { authenticationAllowSuspended } from "../middlewares/authentication";
import { getUserAppeals, submitUserAppeal } from "../controllers/admin";
import { linkPreviewLimiter } from "../middlewares/rateLimiter";
import { getSignedUploadParams } from "../controllers/upload";

const router = Router();

router.use("/", authRouter);
router.use("/", userRouter);
router.use("/", profileRouter);
router.use("/", threadRouter);
router.use("/", likeRouter);
router.use("/", followRouter);
router.use("/", notificationRouter);
router.use("/", bookmarkRouter);
router.use("/", messageRouter);
router.use("/", moderationRouter);
router.use("/", adminRouter);
router.use("/", accountSecurityRouter);
router.post("/appeals", authenticationAllowSuspended, submitUserAppeal);
router.get("/appeals/my", authenticationAllowSuspended, getUserAppeals);
router.get("/link-preview", authentication, linkPreviewLimiter, getLinkPreview);
router.post("/uploads/signature", authentication, getSignedUploadParams);

export default router;
