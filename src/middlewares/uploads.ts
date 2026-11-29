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
      { folder },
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
  limits: {
    fileSize: 1024 * 1024 * 4,
  },
}).fields([
  {
    name: "image",
    maxCount: 4,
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

const multerMiddleware = () => {
  return async (req: Request, res: Response, next: NextFunction) => {
    upload(req, res, async (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(401).json({
            status: false,
            message: "File too large",
          });
        }
        return res.status(500).json({
          status: false,
          message: err.message,
        });
      } else if (err) {
        return res.status(500).json({
          status: false,
          message: err,
        });
      }

      const files = req.files as
        | { [fieldName: string]: Express.Multer.File[] }
        | undefined;

      if (files) {
        try {
          const { image, avatar, cover } = files;
          if (image && image.length > 0) {
            const imagesUrls = await Promise.all(
              image.map(async (img) => {
                const secureUrl = await uploadBufferToCloudinary(
                  img.buffer,
                  "Threads"
                );
                return { image: secureUrl };
              })
            );
            req.body.images = imagesUrls;
          }

          if (avatar && avatar.length > 0) {
            req.body.avatar = await uploadBufferToCloudinary(
              avatar[0].buffer,
              "Profiles"
            );
          }

          if (cover && cover.length > 0) {
            req.body.cover = await uploadBufferToCloudinary(
              cover[0].buffer,
              "Profiles"
            );
          }
        } catch (error) {
          console.log(error);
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
