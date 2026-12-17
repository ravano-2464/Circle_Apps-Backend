import { Request, Response } from "express";
import * as threadServices from "../services/thread";
import { parsePollInput, voteOnPoll } from "../services/poll";
import { validateCleanContent } from "../services/wordFilter";
import {
  cleanupRequestTempFiles,
  rollbackCloudinaryAssets,
  uploadValidatedMediaToCloudinary,
} from "../middlewares/uploads";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../utils/jwtUtils";
// const { formatDistanceToNow } = require('date-fns');

export const getThreads = async (req: Request, res: Response) => {
  try {
    const page = req.query.page ? Number(req.query.page) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const cursor = req.query.cursor ? Number(req.query.cursor) : undefined;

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
      viewerId,
      cursor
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

    // Normalize JSON-encoded images array if sent via Direct-to-Cloudinary upload
    if (typeof body.images === "string") {
      try {
        body.images = JSON.parse(body.images);
      } catch {
        return res.status(400).json({ status: false, message: "Invalid images payload" });
      }
    }

    // Run word filter & content validation BEFORE uploading files to Cloudinary
    const pollData = parsePollInput(body.pollOptions, body.pollDurationHours);
    await validateCleanContent([body.content, ...(pollData?.options ?? [])]);

    const files = req.files as { [fieldName: string]: Express.Multer.File[] } | undefined;
    const hasPendingMedia = Boolean(files?.image && files.image.length > 0);
    const hasDirectMedia = Array.isArray(body.images) && body.images.length > 0;
    if (!body.content && !hasPendingMedia && !hasDirectMedia && !pollData) {
      return res.status(400).json({
        status: false,
        message: "Content or images are required to create a thread.",
      });
    }

    await uploadValidatedMediaToCloudinary(req, res);

    const thread = await threadServices.createThread(body);

    res.json({
      status: true,
      message: "success",
      data: thread,
    });
  } catch (error) {
    await rollbackCloudinaryAssets(res);
    const err = error as unknown as Error;
    console.log(err);

    const cloudErr = error as { http_code?: number; message?: string };
    const isSizeLimit =
      cloudErr?.http_code === 413 ||
      /file size too large|maximum is|too large/i.test(cloudErr?.message || "");
    const statusCode = isSizeLimit
      ? 413
      : err.message?.includes("restricted word") || err.message?.includes("required")
      ? 400
      : 500;

    res.status(statusCode).json({
      status: false,
      message: isSizeLimit
        ? "Media file exceeds Cloudinary account upload limit"
        : err.message,
    });
  } finally {
    await cleanupRequestTempFiles(req);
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


export const getMyDrafts = async (_req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const drafts = await threadServices.getMyDraftsAndScheduled(userId);
    res.json({ status: true, message: "success", data: drafts });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const publishDraft = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const threadId = Number(req.params.threadId);
    const updated = await threadServices.publishDraftThread(userId, threadId);
    res.json({ status: true, message: "Thread published", data: updated });
  } catch (error) {
    const err = error as Error;
    const code = err.message.includes("not found") ? 404 : err.message.includes("Forbidden") ? 403 : 400;
    res.status(code).json({ status: false, message: err.message });
  }
};

export const getHashtagSuggestions = async (req: Request, res: Response) => {
  try {
    const q = String(req.query.q || "");
    const items = await threadServices.suggestHashtags(q);
    res.json({ status: true, message: "success", data: items });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};
