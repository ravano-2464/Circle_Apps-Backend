import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { Request, Response, NextFunction } from "express";
import cloudinaryConfig from "../libs/cloudinary";

cloudinaryConfig();

const storage = multer.memoryStorage();

const uploadBufferToCloudinary = (
  buffer: Buffer,
  folder: string
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "auto" },
      (error, result) => {
        if (error || !result) {
          return reject(error || new Error("Cloudinary upload failed"));
        }
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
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
          const { image, avatar, cover } = files;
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

            const mediaUrls = await Promise.all(
              image.map(async (media) => {
                const secureUrl = await uploadBufferToCloudinary(
                  media.buffer,
                  "Threads"
                );
                return { image: secureUrl };
              })
            );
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

            req.body.avatar = await uploadBufferToCloudinary(
              avatar[0].buffer,
              "Profiles"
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

            req.body.cover = await uploadBufferToCloudinary(
              cover[0].buffer,
              "Profiles"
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
        }
      }

      next();
    });
  };
};

export default multerMiddleware;
