import { Request, Response } from "express";
import { createCloudinarySignature } from "../middlewares/uploads";

const ALLOWED_FOLDERS = ["Threads", "Messages", "Profiles"] as const;
type AllowedFolder = (typeof ALLOWED_FOLDERS)[number];

export const getSignedUploadParams = (req: Request, res: Response) => {
  try {
    const requestedFolder = String(req.body?.folder || "Threads");
    const folder: AllowedFolder = (ALLOWED_FOLDERS as readonly string[]).includes(
      requestedFolder
    )
      ? (requestedFolder as AllowedFolder)
      : "Threads";

    const signed = createCloudinarySignature(folder);
    res.json({
      status: true,
      data: signed,
    });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};
