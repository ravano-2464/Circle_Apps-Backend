"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.togglePinThread = exports.repostThread = exports.updateThread = exports.searchThreads = exports.getFollowingThreads = exports.getThreadsByHashtag = exports.getTrendingHashtags = exports.deleteThread = exports.getReplies = exports.createThread = exports.getMyThread = exports.getThreadByUserId = exports.getThread = exports.getThreads = void 0;
const threadServices = __importStar(require("../services/thread"));
// const { formatDistanceToNow } = require('date-fns');
const getThreads = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const page = req.query.page ? Number(req.query.page) : undefined;
        const limit = req.query.limit ? Number(req.query.limit) : undefined;
        const { threads, pagination } = yield threadServices.getThreads(page, limit);
        res.json({
            status: true,
            message: "success",
            data: threads,
            pagination,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.getThreads = getThreads;
const getThread = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const thread = yield threadServices.getThread(+id);
        res.json({
            status: true,
            message: "success",
            data: thread,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.getThread = getThread;
const getThreadByUserId = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { userId } = req.params;
        const threadData = yield threadServices.getThreadByUserId(+userId);
        res.json({
            status: true,
            message: "success",
            data: threadData,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.getThreadByUserId = getThreadByUserId;
const getMyThread = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = res.locals.user;
        const threadData = yield threadServices.getMyThreads(+userId);
        res.json({
            status: true,
            message: "success",
            data: threadData,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.getMyThread = getMyThread;
const createThread = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { body } = req;
        body.userId = res.locals.user;
        const thread = yield threadServices.createThread(body);
        res.json({
            status: true,
            message: "success",
            data: thread,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.createThread = createThread;
const getReplies = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { id } = req.params;
        const page = req.query.page ? Number(req.query.page) : undefined;
        const limit = req.query.limit ? Number(req.query.limit) : undefined;
        const { replies, pagination } = yield threadServices.getReplies(+id, page, limit);
        res.json({
            status: true,
            message: "success",
            data: replies,
            pagination,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.getReplies = getReplies;
const deleteThread = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { threadId } = req.params;
        const userId = res.locals.user;
        yield threadServices.deleteThread(+threadId, userId);
        res.json({
            status: true,
            message: "success delete thread",
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.deleteThread = deleteThread;
const getTrendingHashtags = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const limit = req.query.limit ? Number(req.query.limit) : 5;
        const trending = yield threadServices.getTrendingHashtags(limit);
        res.json({
            status: true,
            message: "success",
            data: trending,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.getTrendingHashtags = getTrendingHashtags;
const getThreadsByHashtag = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { tag } = req.params;
        const threads = yield threadServices.getThreadsByHashtag(tag);
        res.json({
            status: true,
            message: "success",
            data: threads,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.getThreadsByHashtag = getThreadsByHashtag;
const getFollowingThreads = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = Number(res.locals.user);
        const page = req.query.page ? Number(req.query.page) : undefined;
        const limit = req.query.limit ? Number(req.query.limit) : undefined;
        const { threads, pagination } = yield threadServices.getFollowingThreads(userId, page, limit);
        res.json({
            status: true,
            message: "success",
            data: threads,
            pagination,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.getFollowingThreads = getFollowingThreads;
const searchThreads = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const query = String(req.query.query || "");
        const mediaOnly = req.query.media === "true";
        const threads = yield threadServices.searchThreads(query, mediaOnly);
        res.json({
            status: true,
            message: "success",
            data: threads,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.searchThreads = searchThreads;
const updateThread = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { threadId } = req.params;
        const userId = Number(res.locals.user);
        const { content } = req.body;
        const updated = yield threadServices.updateThread(+threadId, userId, content);
        res.json({
            status: true,
            message: "success update thread",
            data: updated,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        const statusCode = err.message === "Thread not found"
            ? 404
            : err.message.includes("permission")
                ? 403
                : err.message === "Content is required"
                    ? 400
                    : 500;
        res.status(statusCode).json({
            status: false,
            message: err.message,
        });
    }
});
exports.updateThread = updateThread;
const repostThread = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = Number(res.locals.user);
        const { threadId, content } = req.body;
        if (!threadId) {
            return res.status(400).json({
                status: false,
                message: "threadId is required",
            });
        }
        const result = yield threadServices.repostThread(userId, Number(threadId), content);
        res.json({
            status: true,
            message: result.message,
            reposted: result.reposted,
            data: result.data,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        const statusCode = err.message === "Thread not found" ? 404 : 500;
        res.status(statusCode).json({
            status: false,
            message: err.message,
        });
    }
});
exports.repostThread = repostThread;
const togglePinThread = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { threadId } = req.params;
        const userId = Number(res.locals.user);
        const result = yield threadServices.togglePinThread(+threadId, userId);
        res.json({
            status: true,
            message: result.message,
            pinned: result.pinned,
            data: result.data,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        const statusCode = err.message === "Thread not found"
            ? 404
            : err.message.includes("permission")
                ? 403
                : err.message.includes("Only top-level")
                    ? 400
                    : 500;
        res.status(statusCode).json({
            status: false,
            message: err.message,
        });
    }
});
exports.togglePinThread = togglePinThread;
