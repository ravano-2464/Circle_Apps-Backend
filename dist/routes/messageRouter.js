"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authentication_1 = __importDefault(require("../middlewares/authentication"));
const message_1 = require("../controllers/message");
const messageRouter = (0, express_1.Router)();
messageRouter.get("/messages/conversations", authentication_1.default, message_1.getConversations);
messageRouter.get("/messages/:partnerId", authentication_1.default, message_1.getMessagesWithUser);
messageRouter.post("/messages", authentication_1.default, message_1.sendMessage);
exports.default = messageRouter;
