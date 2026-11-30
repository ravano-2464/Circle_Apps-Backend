import { Request, Response } from "express";
import { fetchLinkPreview } from "../services/linkPreview";

export const getLinkPreview = async (req: Request, res: Response) => {
  try {
    const url = String(req.query.url || "").trim();
    if (!url) {
      return res.status(400).json({
        status: false,
        message: "url query parameter is required",
      });
    }

    const preview = await fetchLinkPreview(url);
    res.json({
      status: true,
      message: "success",
      data: preview,
    });
  } catch (error) {
    const err = error as Error;
    const isClientError =
      err.message.includes("Invalid") ||
      err.message.includes("supported") ||
      err.message.includes("not allowed");

    res.status(isClientError ? 400 : 502).json({
      status: false,
      message: err.message,
    });
  }
};
