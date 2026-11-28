"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authentication_1 = __importDefault(require("../middlewares/authentication"));
const bookmark_1 = require("../controllers/bookmark");
const bookmarkRouter = (0, express_1.Router)();
bookmarkRouter.post("/bookmark", authentication_1.default, bookmark_1.toggleBookmark);
bookmarkRouter.get("/bookmarks", authentication_1.default, bookmark_1.getMyBookmarks);
bookmarkRouter.get("/bookmark/:threadId", authentication_1.default, bookmark_1.getBookmarkStatus);
exports.default = bookmarkRouter;
