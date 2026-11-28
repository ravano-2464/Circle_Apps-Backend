import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { Request, Response, NextFunction } from "express";
import cloudinaryConfig from "../libs/cloudinary";
import path from "path";
import fs from "fs";

cloudinaryConfig();

const uploadDir = "./src/uploads";

const removeTempFile = (filePath: string) => {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (cleanupError) {
    console.error(`Failed to remove temp file ${filePath}:`, cleanupError);
  }
};

const cleanupUploadedFiles = (files?: {
  [fieldName: string]: Express.Multer.File[];
}) => {
  if (!files) return;
  Object.values(files)
    .flat()
    .forEach((file) => {
      if (file?.path) {
        removeTempFile(file.path);
      }
    });
};

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(
      null,
      file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname)
    );
  },
});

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
                const imageUrl = await cloudinary.uploader.upload(img.path, {
                  folder: "Threads",
                });
                return {
                  image: imageUrl.secure_url,
                };
              })
            );
            req.body.images = imagesUrls;
          }

          if (avatar && avatar.length > 0) {
            const avatarUrl = await cloudinary.uploader.upload(avatar[0].path, {
              folder: "Profiles",
            });
            req.body.avatar = avatarUrl.secure_url;
          }

          if (cover && cover.length > 0) {
            const coverUrl = await cloudinary.uploader.upload(cover[0].path, {
              folder: "Profiles",
            });
            req.body.cover = coverUrl.secure_url;
          }
        } catch (error) {
          console.log(error);
        } finally {
          cleanupUploadedFiles(files);
        }
      }

      next();
    });
  };
};

export default multerMiddleware;
