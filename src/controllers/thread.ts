import { Request, Response } from "express";
import * as threadServices from "../services/thread";
import { voteOnPoll } from "../services/poll";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../utils/jwtUtils";
// const { formatDistanceToNow } = require('date-fns');

export const getThreads = async (req: Request, res: Response) => {
  try {
    const page = req.query.page ? Number(req.query.page) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;

    let viewerId: number | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      try {
        const decoded = jwt.verify(authHeader.split(" ")[1], getJwtSecret()) as { id?: number };
        if (decoded?.id) viewerId = Number(decoded.id);
      } catch {
        // Ignore invalid optional token on public feed
      }
    }

    const { threads, pagination } = await threadServices.getThreads(
      page,
      limit,
      viewerId
    );

    res.json({
      status: true,
      message: "success",
      data: threads,
      pagination,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getThread = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const thread = await threadServices.getThread(+id);

    res.json({
      status: true,
      message: "success",
      data: thread,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getThreadByUserId = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const threadData = await threadServices.getThreadByUserId(+userId);

    res.json({
      status: true,
      message: "success",
      data: threadData,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getMyThread = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.user;

    const threadData = await threadServices.getMyThreads(+userId);

    res.json({
      status: true,
      message: "success",
      data: threadData,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const createThread = async (req: Request, res: Response) => {
  try {
    const { body } = req;
    body.userId = res.locals.user;

    const thread = await threadServices.createThread(body);

    res.json({
      status: true,
      message: "success",
      data: thread,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    res.status(err.message.includes("restricted word") ? 400 : 500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getReplies = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const page = req.query.page ? Number(req.query.page) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;

    const { replies, pagination } = await threadServices.getReplies(
      +id,
      page,
      limit
    );

    res.json({
      status: true,
      message: "success",
      data: replies,
      pagination,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const deleteThread = async (req: Request, res: Response) => {
  try {
    const { threadId } = req.params;
    const userId = res.locals.user;

    await threadServices.deleteThread(+threadId, userId);
    res.json({
      status: true,
      message: "success delete thread",
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getTrendingHashtags = async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : 5;
    const trending = await threadServices.getTrendingHashtags(limit);

    res.json({
      status: true,
      message: "success",
      data: trending,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getThreadsByHashtag = async (req: Request, res: Response) => {
  try {
    const { tag } = req.params;
    const threads = await threadServices.getThreadsByHashtag(tag);

    res.json({
      status: true,
      message: "success",
      data: threads,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getFollowingThreads = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const page = req.query.page ? Number(req.query.page) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;

    const { threads, pagination } = await threadServices.getFollowingThreads(
      userId,
      page,
      limit
    );

    res.json({
      status: true,
      message: "success",
      data: threads,
      pagination,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const searchThreads = async (req: Request, res: Response) => {
  try {
    const query = String(req.query.query || "");
    const mediaOnly = req.query.media === "true";
    const videoOnly = req.query.video === "true";

    const threads = await threadServices.searchThreads(
      query,
      mediaOnly,
      videoOnly
    );

    res.json({
      status: true,
      message: "success",
      data: threads,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const updateThread = async (req: Request, res: Response) => {
  try {
    const { threadId } = req.params;
    const userId = Number(res.locals.user);
    const { content } = req.body;

    const updated = await threadServices.updateThread(
      +threadId,
      userId,
      content
    );

    res.json({
      status: true,
      message: "success update thread",
      data: updated,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);
    const statusCode =
      err.message === "Thread not found"
        ? 404
        : err.message.includes("permission")
        ? 403
        : err.message === "Content is required"
        ? 400
        : 500;
    res.status(statusCode).json({
      status: false,
      message: err.message,
    });
  }
};

export const repostThread = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const { threadId, content } = req.body;

    if (!threadId) {
      return res.status(400).json({
        status: false,
        message: "threadId is required",
      });
    }

    const result = await threadServices.repostThread(
      userId,
      Number(threadId),
      content
    );

    res.json({
      status: true,
      message: result.message,
      reposted: result.reposted,
      data: result.data,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);
    const statusCode = err.message === "Thread not found" ? 404 : 500;
    res.status(statusCode).json({
      status: false,
      message: err.message,
    });
  }
};

export const togglePinThread = async (req: Request, res: Response) => {
  try {
    const { threadId } = req.params;
    const userId = Number(res.locals.user);

    const result = await threadServices.togglePinThread(+threadId, userId);

    res.json({
      status: true,
      message: result.message,
      pinned: result.pinned,
      data: result.data,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);
    const statusCode =
      err.message === "Thread not found"
        ? 404
        : err.message.includes("permission")
        ? 403
        : err.message.includes("Only top-level")
        ? 400
        : 500;
    res.status(statusCode).json({
      status: false,
      message: err.message,
    });
  }
};

export const votePoll = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const pollId = Number(req.body.pollId);
    const optionId = Number(req.body.optionId);

    const poll = await voteOnPoll(userId, pollId, optionId);
    res.json({
      status: true,
      message: "Vote recorded",
      data: poll,
    });
  } catch (error) {
    const err = error as Error;
    const statusCode =
      err.message === "Poll not found"
        ? 404
        : err.message.includes("ended") ||
          err.message.includes("already voted") ||
          err.message.includes("Invalid") ||
          err.message.includes("required")
        ? 400
        : 500;
    res.status(statusCode).json({
      status: false,
      message: err.message,
    });
  }
};
