import { Router } from "express";
import authentication from "../middlewares/authentication";
import {
  getStatus,
  reportThread,
  toggleBlock,
  toggleMute,
} from "../controllers/moderation";

const moderationRouter = Router();

moderationRouter.post("/moderation/block", authentication, toggleBlock);
moderationRouter.post("/moderation/mute", authentication, toggleMute);
moderationRouter.get(
  "/moderation/status/:targetUserId",
  authentication,
  getStatus
);
moderationRouter.post("/moderation/report", authentication, reportThread);

export default moderationRouter;
