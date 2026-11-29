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
exports.togglePinThread = exports.repostThread = exports.updateThread = exports.searchThreads = exports.getFollowingThreads = exports.getThreadsByHashtag = exports.getTrendingHashtags = exports.getReplies = exports.deleteThread = exports.createThread = exports.getMyThreads = exports.getThreadByUserId = exports.getThread = exports.getThreads = void 0;
const db_1 = __importDefault(require("../db"));
const notification_1 = require("./notification");
const getThreads = (page, limit) => __awaiter(void 0, void 0, void 0, function* () {
    const shouldPaginate = page !== undefined || limit !== undefined;
    const currentPage = Math.max(1, page || 1);
    const currentLimit = Math.min(50, Math.max(1, limit || 10));
    const [threads, total] = yield Promise.all([
        db_1.default.thread.findMany(Object.assign(Object.assign({ where: {
                threadId: null,
            }, orderBy: {
                id: "desc",
            } }, (shouldPaginate
            ? {
                skip: (currentPage - 1) * currentLimit,
                take: currentLimit,
            }
            : {})), { include: {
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
                        reposts: true,
                    },
                },
                repostOf: {
                    include: {
                        image: { select: { image: true } },
                        author: {
                            select: {
                                id: true,
                                username: true,
                                fullname: true,
                                profile: { select: { avatar: true } },
                            },
                        },
                        _count: {
                            select: {
                                replies: true,
                                like: true,
                                reposts: true,
                            },
                        },
                    },
                },
            } })),
        db_1.default.thread.count({
            where: {
                threadId: null,
            },
        }),
    ]);
    const effectiveLimit = shouldPaginate ? currentLimit : total || 1;
    const totalPages = Math.ceil(total / effectiveLimit);
    return {
        threads,
        pagination: {
            page: shouldPaginate ? currentPage : 1,
            limit: effectiveLimit,
            total,
            totalPages,
            hasNextPage: shouldPaginate ? currentPage * currentLimit < total : false,
        },
    };
});
exports.getThreads = getThreads;
const getThread = (threadId) => __awaiter(void 0, void 0, void 0, function* () {
    return yield db_1.default.thread.findFirst({
        where: {
            id: threadId,
            threadId: null,
        },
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
    });
});
exports.getThread = getThread;
const getThreadByUserId = (userId) => __awaiter(void 0, void 0, void 0, function* () {
    return yield db_1.default.thread.findMany({
        where: {
            userId: userId,
            threadId: null,
        },
        orderBy: [{ isPinned: "desc" }, { id: "desc" }],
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
    });
});
exports.getThreadByUserId = getThreadByUserId;
const getMyThreads = (userId) => __awaiter(void 0, void 0, void 0, function* () {
    return yield db_1.default.thread.findMany({
        where: {
            userId: userId,
            threadId: null,
        },
        orderBy: [{ isPinned: "desc" }, { id: "desc" }],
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
    });
});
exports.getMyThreads = getMyThreads;
const createThread = (payload) => __awaiter(void 0, void 0, void 0, function* () {
    if (!payload.content && (!payload.images || payload.images.length === 0)) {
        throw new Error("Content or images are required to create a thread.");
    }
    const parentId = payload.threadId ? +payload.threadId : null;
    const thread = yield db_1.default.thread.create({
        data: {
            content: payload.content,
            userId: payload.userId,
            threadId: parentId,
        },
    });
    if (parentId) {
        const parentThread = yield db_1.default.thread.findUnique({
            where: { id: parentId },
            select: { id: true, userId: true },
        });
        if (parentThread) {
            yield (0, notification_1.createNotification)({
                type: "REPLY",
                recipientId: parentThread.userId,
                actorId: payload.userId,
                threadId: parentThread.id,
            });
        }
    }
    if (payload.images && payload.images.length > 0) {
        yield db_1.default.threadImage.createMany({
            data: payload.images.map((image) => ({
                image: image.image,
                threadId: thread.id,
            })),
        });
    }
    return thread;
});
exports.createThread = createThread;
const deleteThread = (idThread, userId) => __awaiter(void 0, void 0, void 0, function* () {
    const existedThread = yield db_1.default.thread.findFirst({
        where: {
            id: idThread,
        },
    });
    if (!existedThread) {
        throw new Error("Thread not found");
    }
    if (existedThread.userId !== userId) {
        throw new Error("You don't have permission to delete this thread");
    }
    yield db_1.default.thread.delete({
        where: {
            id: idThread,
        },
    });
    yield db_1.default.threadImage.deleteMany({
        where: {
            threadId: idThread,
        },
    });
    return true;
});
exports.deleteThread = deleteThread;
const getReplies = (threadId, page, limit) => __awaiter(void 0, void 0, void 0, function* () {
    const shouldPaginate = page !== undefined || limit !== undefined;
    const currentPage = Math.max(1, page || 1);
    const currentLimit = Math.min(50, Math.max(1, limit || 10));
    const [replies, total] = yield Promise.all([
        db_1.default.thread.findMany(Object.assign(Object.assign({ where: {
                threadId,
            }, orderBy: {
                id: "desc",
            } }, (shouldPaginate
            ? {
                skip: (currentPage - 1) * currentLimit,
                take: currentLimit,
            }
            : {})), { include: {
                image: {
                    select: {
                        image: true,
                    },
                },
                author: {
                    include: {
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
                        reposts: true,
                    },
                },
                repostOf: {
                    include: {
                        image: { select: { image: true } },
                        author: {
                            select: {
                                id: true,
                                username: true,
                                fullname: true,
                                profile: { select: { avatar: true } },
                            },
                        },
                        _count: {
                            select: {
                                replies: true,
                                like: true,
                                reposts: true,
                            },
                        },
                    },
                },
            } })),
        db_1.default.thread.count({
            where: {
                threadId,
            },
        }),
    ]);
    const effectiveLimit = shouldPaginate ? currentLimit : total || 1;
    const totalPages = Math.ceil(total / effectiveLimit);
    return {
        replies,
        pagination: {
            page: shouldPaginate ? currentPage : 1,
            limit: effectiveLimit,
            total,
            totalPages,
            hasNextPage: shouldPaginate ? currentPage * currentLimit < total : false,
        },
    };
});
exports.getReplies = getReplies;
const getTrendingHashtags = (...args_1) => __awaiter(void 0, [...args_1], void 0, function* (limit = 5) {
    const threads = yield db_1.default.thread.findMany({
        where: {
            threadId: null,
            content: {
                not: null,
            },
        },
        orderBy: {
            id: "desc",
        },
        take: 200,
        select: {
            content: true,
        },
    });
    const counts = new Map();
    const hashtagRegex = /#([a-zA-Z0-9_]+)/g;
    for (const t of threads) {
        if (!t.content)
            continue;
        const matches = t.content.matchAll(hashtagRegex);
        const seenInThread = new Set();
        for (const match of matches) {
            const raw = match[1];
            const key = raw.toLowerCase();
            if (seenInThread.has(key))
                continue;
            seenInThread.add(key);
            const existing = counts.get(key);
            if (existing) {
                existing.count += 1;
            }
            else {
                counts.set(key, { tag: "#" + raw, count: 1 });
            }
        }
    }
    return Array.from(counts.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, limit);
});
exports.getTrendingHashtags = getTrendingHashtags;
const getThreadsByHashtag = (tag) => __awaiter(void 0, void 0, void 0, function* () {
    const cleanTag = tag.replace(/^#/, "");
    return yield db_1.default.thread.findMany({
        where: {
            threadId: null,
            content: {
                contains: "#" + cleanTag,
                mode: "insensitive",
            },
        },
        orderBy: {
            id: "desc",
        },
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
    });
});
exports.getThreadsByHashtag = getThreadsByHashtag;
const getFollowingThreads = (userId, page, limit) => __awaiter(void 0, void 0, void 0, function* () {
    const shouldPaginate = page !== undefined || limit !== undefined;
    const currentPage = Math.max(1, page || 1);
    const currentLimit = Math.min(50, Math.max(1, limit || 10));
    const followingRows = yield db_1.default.follow.findMany({
        where: {
            followerId: userId,
        },
        select: {
            followingId: true,
        },
    });
    const followingIds = followingRows.map((row) => row.followingId);
    if (followingIds.length === 0) {
        return {
            threads: [],
            pagination: {
                page: currentPage,
                limit: currentLimit,
                total: 0,
                totalPages: 0,
                hasNextPage: false,
            },
        };
    }
    const [threads, total] = yield Promise.all([
        db_1.default.thread.findMany(Object.assign(Object.assign({ where: {
                threadId: null,
                userId: {
                    in: followingIds,
                },
            }, orderBy: {
                id: "desc",
            } }, (shouldPaginate
            ? {
                skip: (currentPage - 1) * currentLimit,
                take: currentLimit,
            }
            : {})), { include: {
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
                        reposts: true,
                    },
                },
                repostOf: {
                    include: {
                        image: { select: { image: true } },
                        author: {
                            select: {
                                id: true,
                                username: true,
                                fullname: true,
                                profile: { select: { avatar: true } },
                            },
                        },
                        _count: {
                            select: {
                                replies: true,
                                like: true,
                                reposts: true,
                            },
                        },
                    },
                },
            } })),
        db_1.default.thread.count({
            where: {
                threadId: null,
                userId: {
                    in: followingIds,
                },
            },
        }),
    ]);
    const effectiveLimit = shouldPaginate ? currentLimit : total || 1;
    const totalPages = Math.ceil(total / effectiveLimit);
    return {
        threads,
        pagination: {
            page: shouldPaginate ? currentPage : 1,
            limit: effectiveLimit,
            total,
            totalPages,
            hasNextPage: shouldPaginate ? currentPage * currentLimit < total : false,
        },
    };
});
exports.getFollowingThreads = getFollowingThreads;
const searchThreads = (query_1, ...args_1) => __awaiter(void 0, [query_1, ...args_1], void 0, function* (query, mediaOnly = false) {
    const trimmed = query.trim();
    return yield db_1.default.thread.findMany({
        where: Object.assign(Object.assign({ threadId: null }, (trimmed
            ? {
                content: {
                    contains: trimmed,
                    mode: "insensitive",
                },
            }
            : {})), (mediaOnly
            ? {
                image: {
                    some: {},
                },
            }
            : {})),
        orderBy: {
            id: "desc",
        },
        take: 30,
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
    });
});
exports.searchThreads = searchThreads;
const updateThread = (threadId, userId, content) => __awaiter(void 0, void 0, void 0, function* () {
    const trimmed = (content || "").trim();
    if (!trimmed) {
        throw new Error("Content is required");
    }
    const existedThread = yield db_1.default.thread.findFirst({
        where: { id: threadId },
    });
    if (!existedThread) {
        throw new Error("Thread not found");
    }
    if (existedThread.userId !== userId) {
        throw new Error("You do not have permission to edit this thread");
    }
    return yield db_1.default.thread.update({
        where: { id: threadId },
        data: {
            content: trimmed,
            isEdited: true,
        },
    });
});
exports.updateThread = updateThread;
const repostThread = (userId, originalThreadId, quoteContent) => __awaiter(void 0, void 0, void 0, function* () {
    const originalThread = yield db_1.default.thread.findFirst({
        where: { id: originalThreadId },
    });
    if (!originalThread) {
        throw new Error("Thread not found");
    }
    const trimmedQuote = (quoteContent || "").trim();
    if (!trimmedQuote) {
        const existingRepost = yield db_1.default.thread.findFirst({
            where: {
                userId,
                repostOfId: originalThreadId,
                content: null,
                threadId: null,
            },
        });
        if (existingRepost) {
            yield db_1.default.thread.delete({
                where: { id: existingRepost.id },
            });
            return { reposted: false, message: "Repost removed", data: null };
        }
    }
    const created = yield db_1.default.thread.create({
        data: {
            userId,
            repostOfId: originalThreadId,
            content: trimmedQuote || null,
        },
    });
    yield (0, notification_1.createNotification)({
        type: "REPOST",
        recipientId: originalThread.userId,
        actorId: userId,
        threadId: originalThread.id,
    });
    return {
        reposted: true,
        message: trimmedQuote ? "Quote thread posted" : "Thread reposted",
        data: created,
    };
});
exports.repostThread = repostThread;
const togglePinThread = (threadId, userId) => __awaiter(void 0, void 0, void 0, function* () {
    const existedThread = yield db_1.default.thread.findFirst({
        where: { id: threadId },
    });
    if (!existedThread) {
        throw new Error("Thread not found");
    }
    if (existedThread.userId !== userId) {
        throw new Error("You do not have permission to pin this thread");
    }
    if (existedThread.threadId !== null) {
        throw new Error("Only top-level threads can be pinned");
    }
    if (existedThread.isPinned) {
        const updated = yield db_1.default.thread.update({
            where: { id: threadId },
            data: { isPinned: false },
        });
        return { pinned: false, message: "Thread unpinned", data: updated };
    }
    const updated = yield db_1.default.$transaction((tx) => __awaiter(void 0, void 0, void 0, function* () {
        yield tx.thread.updateMany({
            where: { userId, isPinned: true },
            data: { isPinned: false },
        });
        return yield tx.thread.update({
            where: { id: threadId },
            data: { isPinned: true },
        });
    }));
    return { pinned: true, message: "Thread pinned to profile", data: updated };
});
exports.togglePinThread = togglePinThread;
