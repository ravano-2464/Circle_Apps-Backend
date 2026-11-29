"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const multer_1 = __importDefault(require("multer"));
const cloudinary_1 = require("cloudinary");
const cloudinary_2 = __importDefault(require("../libs/cloudinary"));
(0, cloudinary_2.default)();
const storage = multer_1.default.memoryStorage();
const uploadBufferToCloudinary = (buffer, folder) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary_1.v2.uploader.upload_stream({ folder }, (error, result) => {
            if (error || !result) {
                return reject(error || new Error("Cloudinary upload failed"));
            }
            resolve(result.secure_url);
        });
        stream.end(buffer);
    });
};
const upload = (0, multer_1.default)({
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
    return (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
        upload(req, res, (err) => __awaiter(void 0, void 0, void 0, function* () {
            if (err instanceof multer_1.default.MulterError) {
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
            }
            else if (err) {
                return res.status(500).json({
                    status: false,
                    message: err,
                });
            }
            const files = req.files;
            if (files) {
                try {
                    const { image, avatar, cover } = files;
                    if (image && image.length > 0) {
                        const imagesUrls = yield Promise.all(image.map((img) => __awaiter(void 0, void 0, void 0, function* () {
                            const secureUrl = yield uploadBufferToCloudinary(img.buffer, "Threads");
                            return { image: secureUrl };
                        })));
                        req.body.images = imagesUrls;
                    }
                    if (avatar && avatar.length > 0) {
                        req.body.avatar = yield uploadBufferToCloudinary(avatar[0].buffer, "Profiles");
                    }
                    if (cover && cover.length > 0) {
                        req.body.cover = yield uploadBufferToCloudinary(cover[0].buffer, "Profiles");
                    }
                }
                catch (error) {
                    console.log(error);
                    return res.status(500).json({
                        status: false,
                        message: "Failed to upload media to Cloudinary",
                    });
                }
            }
            next();
        }));
    });
};
exports.default = multerMiddleware;
