import { Request, Response } from "express";
import * as wordFilterService from "../services/wordFilter";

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
    const word = await wordFilterService.addBlockedWord(req.body.word);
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
    res.json({ status: true, message: "Thread deleted by admin" });
  } catch (error) {
    const err = error as Error;
    const statusCode = err.message.includes("not found") ? 404 : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};
