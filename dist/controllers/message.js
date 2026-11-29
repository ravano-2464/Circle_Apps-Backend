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
exports.sendMessage = exports.getMessagesWithUser = exports.getConversations = void 0;
const messageService = __importStar(require("../services/message"));
const socket_1 = require("../libs/socket");
const getConversations = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = Number(res.locals.user);
        const data = yield messageService.getConversationsList(userId);
        res.json({
            status: true,
            message: "success",
            data: data.conversations,
            totalUnread: data.totalUnread,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({ status: false, message: err.message });
    }
});
exports.getConversations = getConversations;
const getMessagesWithUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = Number(res.locals.user);
        const partnerId = Number(req.params.partnerId);
        const data = yield messageService.getConversation(userId, partnerId);
        res.json({
            status: true,
            message: "success",
            partner: data.partner,
            data: data.messages,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({ status: false, message: err.message });
    }
});
exports.getMessagesWithUser = getMessagesWithUser;
const sendMessage = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const senderId = Number(res.locals.user);
        const receiverId = Number(req.body.receiverId);
        const { content } = req.body;
        const message = yield messageService.sendMessage(senderId, receiverId, content);
        const io = (0, socket_1.getIO)();
        if (io) {
            io.to(`user:${receiverId}`).emit("receive_message", message);
            io.to(`user:${senderId}`).emit("receive_message", message);
        }
        res.json({
            status: true,
            message: "Message sent",
            data: message,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        const statusCode = err.message === "Recipient not found"
            ? 404
            : err.message.includes("required") || err.message.includes("yourself")
                ? 400
                : 500;
        res.status(statusCode).json({ status: false, message: err.message });
    }
});
exports.sendMessage = sendMessage;
