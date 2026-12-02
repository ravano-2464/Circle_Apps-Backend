import { Request, Response } from "express";
import * as moderationService from "../services/moderation";

export const toggleBlock = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const targetUserId = Number(req.body.targetUserId);
    const result = await moderationService.toggleBlockUser(userId, targetUserId);

    res.json({
      status: true,
      message: result.blocked ? "User blocked" : "User unblocked",
      data: result,
    });
  } catch (error) {
    const err = error as Error;
    const statusCode =
      err.message === "User not found"
        ? 404
        : err.message.includes("yourself") || err.message.includes("required")
        ? 400
        : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};

export const toggleMute = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const targetUserId = Number(req.body.targetUserId);
    const result = await moderationService.toggleMuteUser(userId, targetUserId);

    res.json({
      status: true,
      message: result.muted ? "User muted" : "User unmuted",
      data: result,
    });
  } catch (error) {
    const err = error as Error;
    const statusCode =
      err.message === "User not found"
        ? 404
        : err.message.includes("yourself") || err.message.includes("required")
        ? 400
        : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};

export const getStatus = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const targetUserId = Number(req.params.targetUserId);
    const result = await moderationService.getModerationStatus(
      userId,
      targetUserId
    );

    res.json({
      status: true,
      message: "success",
      data: result,
    });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const reportThread = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const threadId = Number(req.body.threadId);
    const { reason, details } = req.body;

    const report = await moderationService.reportThread(
      userId,
      threadId,
      reason,
      details
    );

    res.status(201).json({
      status: true,
      message: "Thread reported successfully",
      data: report,
    });
  } catch (error) {
    const err = error as Error;
    const statusCode =
      err.message === "Thread not found"
        ? 404
        : err.message.includes("already reported")
        ? 409
        : err.message.includes("required")
        ? 400
        : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};


export const getBlockedList = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const data = await moderationService.getBlockedUsers(userId);
    res.json({ status: true, message: "success", data });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const getMutedList = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const data = await moderationService.getMutedUsers(userId);
    res.json({ status: true, message: "success", data });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};
