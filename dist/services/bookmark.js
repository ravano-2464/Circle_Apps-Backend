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
exports.getBookmarkStatus = exports.getMyBookmarks = exports.toggleBookmark = void 0;
const db_1 = __importDefault(require("../db"));
const toggleBookmark = (threadId, userId) => __awaiter(void 0, void 0, void 0, function* () {
    const existedThread = yield db_1.default.thread.findFirst({
        where: { id: threadId },
    });
    if (!existedThread) {
        throw new Error("Thread not found");
    }
    const existedBookmark = yield db_1.default.bookmark.findFirst({
        where: {
            threadId,
            userId,
        },
    });
    if (existedBookmark) {
        yield db_1.default.bookmark.delete({
            where: {
                id: existedBookmark.id,
            },
        });
        return { bookmarked: false, message: "Thread removed from bookmarks" };
    }
    yield db_1.default.bookmark.create({
        data: {
            threadId,
            userId,
        },
    });
    return { bookmarked: true, message: "Thread saved to bookmarks" };
});
exports.toggleBookmark = toggleBookmark;
const getMyBookmarks = (userId) => __awaiter(void 0, void 0, void 0, function* () {
    const bookmarks = yield db_1.default.bookmark.findMany({
        where: {
            userId,
        },
        orderBy: {
            createdAt: "desc",
        },
        include: {
            thread: {
                include: {
                    image: {
                        select: {
                            image: true,
                        },
                    },
                    author: {
                        select: {
                            id: true,
                            username: true,
                            fullname: true,
                            profile: {
                                select: {
                                    avatar: true,
                                },
                            },
                        },
                    },
                    _count: {
                        select: {
                            replies: true,
                            like: true,
                        },
                    },
                },
            },
        },
    });
    return bookmarks.map((b) => b.thread);
});
exports.getMyBookmarks = getMyBookmarks;
const getBookmarkStatus = (threadId, userId) => __awaiter(void 0, void 0, void 0, function* () {
    const bookmark = yield db_1.default.bookmark.findFirst({
        where: {
            threadId,
            userId,
        },
    });
    return Boolean(bookmark);
});
exports.getBookmarkStatus = getBookmarkStatus;
