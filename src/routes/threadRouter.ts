import { Router } from "express";
import uploadMiddleware from "../middlewares/uploads";
import authentication from "../middlewares/authentication";
import {
  createThread,
  getReplies,
  getThread,
  getThreadByUserId,
  getHashtagSuggestions,
  getMyDrafts,
  getThreads,
  publishDraft,
  deleteThread,
  getMyThread,
  getTrendingHashtags,
  getThreadsByHashtag,
  getFollowingThreads,
  searchThreads,
  updateThread,
  repostThread,
  togglePinThread,
  votePoll,
} from "../controllers/thread";

const threadRouter = Router();

threadRouter.post("/thread", authentication, uploadMiddleware(), createThread);
threadRouter.post("/thread/repost", authentication, repostThread);
threadRouter.post("/thread/poll/vote", authentication, votePoll);
threadRouter.get("/threads", getThreads);
threadRouter.get("/my-drafts", authentication, getMyDrafts);
threadRouter.patch("/thread/:threadId/publish", authentication, publishDraft);
threadRouter.get("/hashtags/suggest", getHashtagSuggestions);
threadRouter.get("/threads/following", authentication, getFollowingThreads);
threadRouter.get("/search-threads", searchThreads);
threadRouter.get("/threads/trending", getTrendingHashtags);
threadRouter.get("/threads/hashtag/:tag", getThreadsByHashtag);
threadRouter.get("/thread/:id", getThread);
threadRouter.get("/my-thread", authentication, getMyThread);
threadRouter.get("/thread-user/:userId", getThreadByUserId);
threadRouter.get("/replies/:id", authentication, getReplies);
threadRouter.patch("/thread/:threadId", authentication, updateThread);
threadRouter.patch("/thread/:threadId/pin", authentication, togglePinThread);
threadRouter.delete("/thread/:threadId", authentication, deleteThread);

export default threadRouter;
