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
exports.getConversationsList = exports.getConversation = exports.sendMessage = void 0;
const db_1 = __importDefault(require("../db"));
const sendMessage = (senderId, receiverId, content) => __awaiter(void 0, void 0, void 0, function* () {
    const trimmed = (content || "").trim();
    if (!trimmed) {
        throw new Error("Message content is required");
    }
    if (senderId === receiverId) {
        throw new Error("Cannot send message to yourself");
    }
    const receiver = yield db_1.default.user.findUnique({
        where: { id: receiverId },
        select: { id: true },
    });
    if (!receiver) {
        throw new Error("Recipient not found");
    }
    return yield db_1.default.message.create({
        data: {
            senderId,
            receiverId,
            content: trimmed,
        },
        include: {
            sender: {
                select: {
                    id: true,
                    username: true,
                    fullname: true,
                    profile: { select: { avatar: true } },
                },
            },
            receiver: {
                select: {
                    id: true,
                    username: true,
                    fullname: true,
                    profile: { select: { avatar: true } },
                },
            },
        },
    });
});
exports.sendMessage = sendMessage;
const getConversation = (userId, partnerId) => __awaiter(void 0, void 0, void 0, function* () {
    yield db_1.default.message.updateMany({
        where: {
            senderId: partnerId,
            receiverId: userId,
            isRead: false,
        },
        data: {
            isRead: true,
        },
    });
    const [partner, messages] = yield Promise.all([
        db_1.default.user.findUnique({
            where: { id: partnerId },
            select: {
                id: true,
                username: true,
                fullname: true,
                profile: { select: { avatar: true } },
            },
        }),
        db_1.default.message.findMany({
            where: {
                OR: [
                    { senderId: userId, receiverId: partnerId },
                    { senderId: partnerId, receiverId: userId },
                ],
            },
            orderBy: {
                createdAt: "asc",
            },
            include: {
                sender: {
                    select: {
                        id: true,
                        username: true,
                        fullname: true,
                        profile: { select: { avatar: true } },
                    },
                },
            },
        }),
    ]);
    return { partner, messages };
});
exports.getConversation = getConversation;
const getConversationsList = (userId) => __awaiter(void 0, void 0, void 0, function* () {
    const allMessages = yield db_1.default.message.findMany({
        where: {
            OR: [{ senderId: userId }, { receiverId: userId }],
        },
        orderBy: {
            createdAt: "desc",
        },
        include: {
            sender: {
                select: {
                    id: true,
                    username: true,
                    fullname: true,
                    profile: { select: { avatar: true } },
                },
            },
            receiver: {
                select: {
                    id: true,
                    username: true,
                    fullname: true,
                    profile: { select: { avatar: true } },
                },
            },
        },
    });
    const map = new Map();
    let totalUnread = 0;
    for (const msg of allMessages) {
        const isIncoming = msg.receiverId === userId;
        const partner = isIncoming ? msg.sender : msg.receiver;
        const isUnread = isIncoming && !msg.isRead;
        if (isUnread)
            totalUnread += 1;
        const existing = map.get(partner.id);
        if (!existing) {
            map.set(partner.id, {
                partner,
                lastMessage: {
                    id: msg.id,
                    content: msg.content,
                    senderId: msg.senderId,
                    createdAt: msg.createdAt,
                },
                unreadCount: isUnread ? 1 : 0,
            });
        }
        else if (isUnread) {
            existing.unreadCount += 1;
        }
    }
    return {
        conversations: Array.from(map.values()),
        totalUnread,
    };
});
exports.getConversationsList = getConversationsList;
