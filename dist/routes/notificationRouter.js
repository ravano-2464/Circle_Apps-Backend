"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authentication_1 = __importDefault(require("../middlewares/authentication"));
const notification_1 = require("../controllers/notification");
const notificationRouter = (0, express_1.Router)();
notificationRouter.get("/notifications", authentication_1.default, notification_1.getNotifications);
notificationRouter.patch("/notifications/read-all", authentication_1.default, notification_1.markAllAsRead);
notificationRouter.patch("/notifications/:id/read", authentication_1.default, notification_1.markAsRead);
exports.default = notificationRouter;
