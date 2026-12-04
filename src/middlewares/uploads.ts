import fs from "fs";
import os from "os";
import path from "path";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { Request, Response, NextFunction } from "express";
import cloudinaryConfig from "../libs/cloudinary";

cloudinaryConfig();

const CHUNK_SIZE_BYTES = 6 * 1024 * 1024; // 6 MB chunks for large videos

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

const uploadFileToCloudinary = (
  filePath: string,
  folder: string,
  isVideo: boolean
): Promise<string> => {
  if (isVideo) {
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload_large(
        filePath,
        {
          folder,
          resource_type: "auto",
          chunk_size: CHUNK_SIZE_BYTES,
        },
        (error, result) => {
          if (error || !result) {
            return reject(error || new Error("Cloudinary upload failed"));
          }
          resolve(result.secure_url);
        }
      );
    });
  }

  return cloudinary.uploader
    .upload(filePath, {
      folder,
      resource_type: "auto",
    })
    .then((result) => result.secure_url);
};

const cleanupTempFiles = async (files?: {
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

const upload = multer({
  storage,
}).fields([
  {
    name: "image",
  },
  {
    name: "avatar",
    maxCount: 1,
  },
  {
    name: "cover",
    maxCount: 1,
  },
  {
    name: "media",
    maxCount: 1,
  },
]);

const validateFileMedia = (file: Express.Multer.File, allowVideo: boolean) => {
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

  return null;
};

const multerMiddleware = () => {
  return async (req: Request, res: Response, next: NextFunction) => {
    upload(req, res, async (err) => {
      if (err) {
        return next(err);
      }

      const files = req.files as
        | { [fieldName: string]: Express.Multer.File[] }
        | undefined;

      if (files) {
        try {
          const { image, avatar, cover, media } = files;
          if (image && image.length > 0) {
            for (const media of image) {
              const validationError = validateFileMedia(media, true);
              if (validationError) {
                return res.status(validationError.status).json({
                  status: false,
                  message: validationError.message,
                });
              }
            }

            // Upload sequentially to avoid memory & bandwidth spikes on multi-video posts
            const mediaUrls: { image: string }[] = [];
            for (const media of image) {
              const secureUrl = await uploadFileToCloudinary(
                media.path,
                "Threads",
                media.mimetype.startsWith("video/")
              );
              mediaUrls.push({ image: secureUrl });
            }
            req.body.images = mediaUrls;
          }

          if (avatar && avatar.length > 0) {
            const validationError = validateFileMedia(avatar[0], false);
            if (validationError) {
              return res.status(validationError.status).json({
                status: false,
                message: validationError.message,
              });
            }

            req.body.avatar = await uploadFileToCloudinary(
              avatar[0].path,
              "Profiles",
              false
            );
          }

          if (cover && cover.length > 0) {
            const validationError = validateFileMedia(cover[0], false);
            if (validationError) {
              return res.status(validationError.status).json({
                status: false,
                message: validationError.message,
              });
            }

            req.body.cover = await uploadFileToCloudinary(
              cover[0].path,
              "Profiles",
              false
            );
          }

          if (media && media.length > 0) {
            const validationError = validateFileMedia(media[0], true);
            if (validationError) {
              return res.status(validationError.status).json({
                status: false,
                message: validationError.message,
              });
            }

            req.body.mediaUrl = await uploadFileToCloudinary(
              media[0].path,
              "Messages",
              media[0].mimetype.startsWith("video/")
            );
          }
        } catch (error) {
          console.log(error);
          const cloudErr = error as { http_code?: number; message?: string };
          const msg = cloudErr?.message || "";
          const isSizeLimit =
            cloudErr?.http_code === 413 ||
            /file size too large|maximum is|too large/i.test(msg);

          if (isSizeLimit) {
            return res.status(413).json({
              status: false,
              message: "Media file exceeds Cloudinary account upload limit",
            });
          }

          if (cloudErr?.http_code === 400 && msg) {
            return res.status(400).json({
              status: false,
              message: msg,
            });
          }

          return res.status(500).json({
            status: false,
            message: "Failed to upload media to Cloudinary",
          });
        } finally {
          await cleanupTempFiles(files);
        }
      }

      next();
    });
  };
};

export default multerMiddleware;
