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
exports.markAllAsRead = exports.markAsRead = exports.getNotifications = exports.createNotification = void 0;
const db_1 = __importDefault(require("../db"));
const socket_1 = require("../libs/socket");
const createNotification = (_a) => __awaiter(void 0, [_a], void 0, function* ({ type, recipientId, actorId, threadId = null, }) {
    if (recipientId === actorId) {
        return null;
    }
    const notification = yield db_1.default.notification.create({
        data: {
            type,
            recipientId,
            actorId,
            threadId,
        },
        include: {
            actor: {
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
            thread: {
                select: {
                    id: true,
                    content: true,
                },
            },
        },
    });
    const io = (0, socket_1.getIO)();
    if (io) {
        io.to(`user:${recipientId}`).emit("new_notification", notification);
    }
    return notification;
});
exports.createNotification = createNotification;
const getNotifications = (userId) => __awaiter(void 0, void 0, void 0, function* () {
    const [notifications, unreadCount] = yield Promise.all([
        db_1.default.notification.findMany({
            where: {
                recipientId: userId,
            },
            orderBy: {
                createdAt: "desc",
            },
            take: 50,
            include: {
                actor: {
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
                thread: {
                    select: {
                        id: true,
                        content: true,
                    },
                },
            },
        }),
        db_1.default.notification.count({
            where: {
                recipientId: userId,
                isRead: false,
            },
        }),
    ]);
    return { notifications, unreadCount };
});
exports.getNotifications = getNotifications;
const markAsRead = (notificationId, userId) => __awaiter(void 0, void 0, void 0, function* () {
    return yield db_1.default.notification.updateMany({
        where: {
            id: notificationId,
            recipientId: userId,
        },
        data: {
            isRead: true,
        },
    });
});
exports.markAsRead = markAsRead;
const markAllAsRead = (userId) => __awaiter(void 0, void 0, void 0, function* () {
    return yield db_1.default.notification.updateMany({
        where: {
            recipientId: userId,
            isRead: false,
        },
        data: {
            isRead: true,
        },
    });
});
exports.markAllAsRead = markAllAsRead;
