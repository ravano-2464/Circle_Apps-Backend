import { Request, Response } from "express";
import * as bookmarkService from "../services/bookmark";

export const toggleBookmark = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const threadId = Number(req.body.threadId);

    if (!threadId) {
      return res.status(400).json({
        status: false,
        message: "threadId is required",
      });
    }

    const result = await bookmarkService.toggleBookmark(threadId, userId);

    res.json({
      status: true,
      message: result.message,
      bookmarked: result.bookmarked,
    });
  } catch (error) {
    const err = error as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getMyBookmarks = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const threads = await bookmarkService.getMyBookmarks(userId);

    res.json({
      status: true,
      message: "success",
      data: threads,
    });
  } catch (error) {
    const err = error as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getBookmarkStatus = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const threadId = Number(req.params.threadId);
    const isBookmarked = await bookmarkService.getBookmarkStatus(
      threadId,
      userId
    );

    res.json({
      status: true,
      message: "success",
      isBookmarked,
    });
  } catch (error) {
    const err = error as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};
