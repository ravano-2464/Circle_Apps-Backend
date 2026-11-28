import { Router } from "express";
import authentication from "../middlewares/authentication";
import {
  getBookmarkStatus,
  getMyBookmarks,
  toggleBookmark,
} from "../controllers/bookmark";

const bookmarkRouter = Router();

bookmarkRouter.post("/bookmark", authentication, toggleBookmark);
bookmarkRouter.get("/bookmarks", authentication, getMyBookmarks);
bookmarkRouter.get("/bookmark/:threadId", authentication, getBookmarkStatus);

export default bookmarkRouter;
