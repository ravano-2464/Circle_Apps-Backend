import fs from "fs";
import os from "os";
import path from "path";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { Request, Response, NextFunction } from "express";
import cloudinaryConfig from "../libs/cloudinary";

cloudinaryConfig();

export const MAX_FILES_PER_REQUEST = 10;
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50 MB
export const MAX_TOTAL_UPLOAD_SIZE = 100 * 1024 * 1024; // 100 MB
const CHUNK_SIZE_BYTES = 6 * 1024 * 1024;

export interface UploadedCloudinaryAsset {
  url: string;
  publicId: string;
  resourceType: "image" | "video";
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, os.tmpdir());
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "");
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `circle-upload-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_VIDEO_SIZE,
    files: MAX_FILES_PER_REQUEST,
  },
}).fields([
  { name: "image", maxCount: MAX_FILES_PER_REQUEST },
  { name: "avatar", maxCount: 1 },
  { name: "cover", maxCount: 1 },
  { name: "media", maxCount: 1 },
]);

const readFileHeader = async (filePath: string, length = 16): Promise<Buffer> => {
  const handle = await fs.promises.open(filePath, "r");
  try {
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, 0);
    return buffer;
  } finally {
    await handle.close();
  }
};

export const validateMagicBytes = async (
  filePath: string,
  mimetype: string
): Promise<boolean> => {
  try {
    const header = await readFileHeader(filePath, 16);
    if (mimetype.startsWith("image/")) {
      const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
      const isPng =
        header[0] === 0x89 &&
        header[1] === 0x50 &&
        header[2] === 0x4e &&
        header[3] === 0x47;
      const isGif = header.subarray(0, 4).toString("ascii") === "GIF8";
      const isWebp =
        header.subarray(0, 4).toString("ascii") === "RIFF" &&
        header.subarray(8, 12).toString("ascii") === "WEBP";
      return isJpeg || isPng || isGif || isWebp;
    }

    if (mimetype.startsWith("video/")) {
      const isMp4OrMov = header.subarray(4, 8).toString("ascii") === "ftyp";
      const isWebm =
        header[0] === 0x1a &&
        header[1] === 0x45 &&
        header[2] === 0xdf &&
        header[3] === 0xa3;
      const isOgg = header.subarray(0, 4).toString("ascii") === "OggS";
      return isMp4OrMov || isWebm || isOgg;
    }

    return false;
  } catch {
    return false;
  }
};

const validateFileMedia = async (
  file: Express.Multer.File,
  allowVideo: boolean
): Promise<{ status: number; message: string } | null> => {
  const isVideo = file.mimetype.startsWith("video/");
  const isImage = file.mimetype.startsWith("image/");

  if (!isImage && !(allowVideo && isVideo)) {
    return {
      status: 400,
      message: allowVideo
        ? "Only image and video files are allowed"
        : "Only image files are allowed",
    };
  }

  if (isImage && file.size > MAX_IMAGE_SIZE) {
    return {
      status: 413,
      message: "Image size exceeds 10 MB limit",
    };
  }

  if (isVideo && file.size > MAX_VIDEO_SIZE) {
    return {
      status: 413,
      message: "Video size exceeds 50 MB limit",
    };
  }

  const validSignature = await validateMagicBytes(file.path, file.mimetype);
  if (!validSignature) {
    return {
      status: 400,
      message: "Invalid or corrupted media file signature",
    };
  }

  return null;
};

export const cleanupTempFiles = async (files?: {
  [fieldName: string]: Express.Multer.File[];
}) => {
  if (!files) return;
  const allFiles = Object.values(files).flat();
  await Promise.all(
    allFiles.map((file) =>
      file.path ? fs.promises.unlink(file.path).catch(() => {}) : Promise.resolve()
    )
  );
};

export const cleanupRequestTempFiles = async (req: Request) => {
  const files = req.files as
    | { [fieldName: string]: Express.Multer.File[] }
    | undefined;
  await cleanupTempFiles(files);
};

export const destroyCloudinaryAssets = async (
  assets: UploadedCloudinaryAsset[]
) => {
  if (!assets || assets.length === 0) return;
  await Promise.allSettled(
    assets.map((asset) =>
      cloudinary.uploader
        .destroy(asset.publicId, { resource_type: asset.resourceType })
        .catch((err) => console.error("Cloudinary cleanup error:", err))
    )
  );
};

export const parseCloudinaryUrl = (
  url: string
): UploadedCloudinaryAsset | null => {
  if (!url || !url.includes("res.cloudinary.com")) return null;
  try {
    const parsed = new URL(url);
    const match = parsed.pathname.match(/\/(image|video)\/upload\/(?:v\d+\/)?(.+)$/);
    if (!match) return null;
    const resourceType = match[1] === "video" ? "video" : "image";
    const publicId = match[2].replace(/\.[^/.]+$/, "");
    if (!publicId) return null;
    return { url, publicId, resourceType };
  } catch {
    return null;
  }
};

export const destroyCloudinaryUrls = async (
  urls: Array<string | null | undefined>
): Promise<void> => {
  const assets = urls
    .map((u) => (u ? parseCloudinaryUrl(u) : null))
    .filter((a): a is UploadedCloudinaryAsset => Boolean(a));
  if (assets.length > 0) {
    await destroyCloudinaryAssets(assets);
  }
};

export const rollbackCloudinaryAssets = async (res: Response) => {
  const assets = res.locals.uploadedCloudinaryAssets as
    | UploadedCloudinaryAsset[]
    | undefined;
  if (assets && assets.length > 0) {
    await destroyCloudinaryAssets(assets);
    res.locals.uploadedCloudinaryAssets = [];
  }
};

const uploadFileToCloudinary = (
  filePath: string,
  folder: string,
  isVideo: boolean
): Promise<UploadedCloudinaryAsset> => {
  const resourceType: "image" | "video" = isVideo ? "video" : "image";

  if (isVideo) {
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload_large(
        filePath,
        {
          folder,
          resource_type: "video",
          chunk_size: CHUNK_SIZE_BYTES,
        },
        (error, result) => {
          if (error || !result) {
            return reject(error || new Error("Cloudinary upload failed"));
          }
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            resourceType: "video",
          });
        }
      );
    });
  }

  return cloudinary.uploader
    .upload(filePath, {
      folder,
      resource_type: resourceType,
    })
    .then((result) => ({
      url: result.secure_url,
      publicId: result.public_id,
      resourceType: "image",
    }));
};

export const uploadValidatedMediaToCloudinary = async (
  req: Request,
  res: Response
) => {
  const files = req.files as
    | { [fieldName: string]: Express.Multer.File[] }
    | undefined;
  if (!files) return;

  const uploaded: UploadedCloudinaryAsset[] = [];
  res.locals.uploadedCloudinaryAssets = uploaded;

  try {
    const { image, avatar, cover, media } = files;

    if (image && image.length > 0) {
      const mediaUrls: { image: string }[] = [];
      for (const item of image) {
        const asset = await uploadFileToCloudinary(
          item.path,
          "Threads",
          item.mimetype.startsWith("video/")
        );
        uploaded.push(asset);
        mediaUrls.push({ image: asset.url });
      }
      req.body.images = mediaUrls;
    }

    if (avatar && avatar.length > 0) {
      const asset = await uploadFileToCloudinary(avatar[0].path, "Profiles", false);
      uploaded.push(asset);
      req.body.avatar = asset.url;
    }

    if (cover && cover.length > 0) {
      const asset = await uploadFileToCloudinary(cover[0].path, "Profiles", false);
      uploaded.push(asset);
      req.body.cover = asset.url;
    }

    if (media && media.length > 0) {
      const asset = await uploadFileToCloudinary(
        media[0].path,
        "Messages",
        media[0].mimetype.startsWith("video/")
      );
      uploaded.push(asset);
      req.body.mediaUrl = asset.url;
    }
  } catch (error) {
    await destroyCloudinaryAssets(uploaded);
    res.locals.uploadedCloudinaryAssets = [];
    throw error;
  }
};

export const parseMultipartMiddleware = () => {
  return (req: Request, res: Response, next: NextFunction) => {
    upload(req, res, async (err) => {
      if (err) {
        return next(err);
      }

      const files = req.files as
        | { [fieldName: string]: Express.Multer.File[] }
        | undefined;

      if (!files) {
        return next();
      }

      const allFiles = Object.values(files).flat();
      if (allFiles.length === 0) {
        return next();
      }

      if (allFiles.length > MAX_FILES_PER_REQUEST) {
        await cleanupTempFiles(files);
        return res.status(400).json({
          status: false,
          message: `Maximum ${MAX_FILES_PER_REQUEST} files allowed per request`,
        });
      }

      const totalSize = allFiles.reduce((sum, f) => sum + (f.size || 0), 0);
      if (totalSize > MAX_TOTAL_UPLOAD_SIZE) {
        await cleanupTempFiles(files);
        return res.status(413).json({
          status: false,
          message: "Total upload size exceeds 100 MB limit",
        });
      }

      try {
        for (const item of files.image || []) {
          const validationError = await validateFileMedia(item, true);
          if (validationError) {
            await cleanupTempFiles(files);
            return res.status(validationError.status).json({
              status: false,
              message: validationError.message,
            });
          }
        }

        for (const item of files.media || []) {
          const validationError = await validateFileMedia(item, true);
          if (validationError) {
            await cleanupTempFiles(files);
            return res.status(validationError.status).json({
              status: false,
              message: validationError.message,
            });
          }
        }

        for (const item of [...(files.avatar || []), ...(files.cover || [])]) {
          const validationError = await validateFileMedia(item, false);
          if (validationError) {
            await cleanupTempFiles(files);
            return res.status(validationError.status).json({
              status: false,
              message: validationError.message,
            });
          }
        }

        return next();
      } catch (validationErr) {
        await cleanupTempFiles(files);
        return next(validationErr);
      }
    });
  };
};

export const createCloudinarySignature = (
  folder: "Threads" | "Messages" | "Profiles"
) => {
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;

  if (!apiSecret || !apiKey || !cloudName) {
    throw new Error("Cloudinary credentials are not configured");
  }

  const timestamp = Math.round(Date.now() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    apiSecret
  );

  return {
    signature,
    timestamp,
    folder,
    apiKey,
    cloudName,
  };
};

export default parseMultipartMiddleware;
