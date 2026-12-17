import { Request, Response } from "express";
import * as wordFilterService from "../services/wordFilter";
import * as adminUserService from "../services/adminUser";
import { listAdminAuditLogs, recordAdminAction } from "../services/auditLog";

export const getBlockedWords = async (_req: Request, res: Response) => {
  try {
    const words = await wordFilterService.listBlockedWords();
    res.json({ status: true, message: "success", data: words });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const createBlockedWord = async (req: Request, res: Response) => {
  try {
    const matchMode = req.body.matchMode === "EXACT" ? "EXACT" : "CONTAINS";
    const word = await wordFilterService.addBlockedWord(req.body.word, matchMode);
    await recordAdminAction({
      actorId: Number(res.locals.user),
      targetType: "BLOCKED_WORD",
      targetId: word.id,
      action: "BLOCKED_WORD_ADD",
      metadata: { word: word.word, matchMode: word.matchMode },
    });
    res.status(201).json({
      status: true,
      message: "Word added to filter list",
      data: word,
    });
  } catch (error) {
    const err = error as Error;
    const statusCode = err.message.includes("already exists")
      ? 409
      : err.message.includes("required")
      ? 400
      : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};

export const toggleBlockedWord = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const updated = await wordFilterService.toggleBlockedWord(id);
    await recordAdminAction({
      actorId: Number(res.locals.user),
      targetType: "BLOCKED_WORD",
      targetId: id,
      action: "BLOCKED_WORD_TOGGLE",
      metadata: { isActive: updated.isActive },
    });
    res.json({
      status: true,
      message: updated.isActive ? "Word filter enabled" : "Word allowed",
      data: updated,
    });
  } catch (error) {
    const err = error as Error;
    const statusCode = err.message.includes("not found") ? 404 : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};

export const removeBlockedWord = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    await wordFilterService.deleteBlockedWord(id);
    await recordAdminAction({
      actorId: Number(res.locals.user),
      targetType: "BLOCKED_WORD",
      targetId: id,
      action: "BLOCKED_WORD_DELETE",
    });
    res.json({ status: true, message: "Word removed from filter list" });
  } catch (error) {
    const err = error as Error;
    const statusCode = err.message.includes("not found") ? 404 : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};

export const getReports = async (_req: Request, res: Response) => {
  try {
    const reports = await wordFilterService.listThreadReports();
    res.json({ status: true, message: "success", data: reports });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};


export const dismissReport = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    await wordFilterService.dismissThreadReport(id);
    await recordAdminAction({
      actorId: Number(res.locals.user),
      targetType: "THREAD_REPORT",
      targetId: id,
      action: "REPORT_DISMISS",
    });
    res.json({ status: true, message: "Report dismissed" });
  } catch (error) {
    const err = error as Error;
    const statusCode = err.message.includes("not found") ? 404 : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};

export const removeReportedThread = async (req: Request, res: Response) => {
  try {
    const threadId = Number(req.params.threadId);
    await wordFilterService.deleteReportedThread(threadId);
    await recordAdminAction({
      actorId: Number(res.locals.user),
      targetType: "THREAD",
      targetId: threadId,
      action: "ADMIN_THREAD_DELETE",
    });
    res.json({ status: true, message: "Thread deleted by admin" });
  } catch (error) {
    const err = error as Error;
    const statusCode = err.message.includes("not found") ? 404 : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};

const getUserActionErrorStatus = (message: string) => {
  if (message.includes("not found")) return 404;
  if (
    message.includes("cannot") ||
    message.includes("Cannot") ||
    message.includes("must be between") ||
    message.includes("Invalid role")
  ) {
    return 400;
  }
  return 500;
};

export const getAdminUsers = async (req: Request, res: Response) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    const statusParam =
      typeof req.query.status === "string" ? req.query.status : "all";
    const status = (["all", "active", "suspended", "admin"].includes(statusParam)
      ? statusParam
      : "all") as adminUserService.AdminUserStatusFilter;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;

    const result = await adminUserService.listUsersForAdmin({
      search,
      status,
      page,
      limit,
    });
    res.json({ status: true, message: "success", data: result });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const suspendUserAccount = async (req: Request, res: Response) => {
  try {
    const adminId = Number(res.locals.user);
    const targetUserId = Number(req.params.id);
    const days = Number(req.body.days);
    const reason =
      typeof req.body?.reason === "string" ? req.body.reason : undefined;
    const updated = await adminUserService.suspendUser(
      adminId,
      targetUserId,
      days,
      reason
    );
    res.json({
      status: true,
      message: "User account suspended",
      data: updated,
    });
  } catch (error) {
    const err = error as Error;
    res
      .status(getUserActionErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const unsuspendUserAccount = async (req: Request, res: Response) => {
  try {
    const targetUserId = Number(req.params.id);
    const updated = await adminUserService.unsuspendUser(targetUserId, Number(res.locals.user));
    res.json({
      status: true,
      message: "User suspension lifted",
      data: updated,
    });
  } catch (error) {
    const err = error as Error;
    res
      .status(getUserActionErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const banUserAccount = async (req: Request, res: Response) => {
  try {
    const adminId = Number(res.locals.user);
    const targetUserId = Number(req.params.id);
    const reason =
      typeof req.body?.reason === "string" ? req.body.reason : undefined;
    const banned = await adminUserService.banUserPermanently(
      adminId,
      targetUserId,
      reason
    );
    res.json({
      status: true,
      message: "User permanently banned and deleted",
      data: banned,
    });
  } catch (error) {
    const err = error as Error;
    res
      .status(getUserActionErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const getBannedEmails = async (_req: Request, res: Response) => {
  try {
    const emails = await adminUserService.listBannedEmails();
    res.json({ status: true, message: "success", data: emails });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const changeUserRole = async (req: Request, res: Response) => {
  try {
    const adminId = Number(res.locals.user);
    const targetUserId = Number(req.params.id);
    const role = req.body?.role as "USER" | "ADMIN";
    const updated = await adminUserService.updateUserRole(
      adminId,
      targetUserId,
      role
    );
    res.json({
      status: true,
      message: "User role updated",
      data: updated,
    });
  } catch (error) {
    const err = error as Error;
    res
      .status(getUserActionErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const removeBannedEmail = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const removed = await adminUserService.unbanEmail(id, Number(res.locals.user));
    res.json({
      status: true,
      message: "Email unbanned",
      data: removed,
    });
  } catch (error) {
    const err = error as Error;
    res
      .status(getUserActionErrorStatus(err.message))
      .json({ status: false, message: err.message });
  }
};

export const getAuditLogs = async (req: Request, res: Response) => {
  try {
    const limit = Number(req.query.limit) || 50;
    const logs = await listAdminAuditLogs(limit);
    res.json({ status: true, message: "success", data: logs });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};
