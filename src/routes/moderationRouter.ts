import { Router } from "express";
import authentication from "../middlewares/authentication";
import {
  getBlockedList,
  getMutedList,
  getStatus,
  reportThread,
  toggleBlock,
  toggleMute,
} from "../controllers/moderation";

const moderationRouter = Router();

moderationRouter.post("/moderation/block", authentication, toggleBlock);
moderationRouter.post("/moderation/mute", authentication, toggleMute);
moderationRouter.get("/moderation/blocked", authentication, getBlockedList);
moderationRouter.get("/moderation/muted", authentication, getMutedList);
moderationRouter.get(
  "/moderation/status/:targetUserId",
  authentication,
  getStatus
);
moderationRouter.post("/moderation/report", authentication, reportThread);

export default moderationRouter;
