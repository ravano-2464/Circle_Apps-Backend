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
exports.follow = void 0;
const db_1 = __importDefault(require("../db"));
const notification_1 = require("./notification");
const follow = (followerId, followingId) => __awaiter(void 0, void 0, void 0, function* () {
    const existingFollow = yield db_1.default.follow.findFirst({
        where: {
            followerId,
            followingId
        }
    });
    if (existingFollow) {
        yield db_1.default.follow.deleteMany({
            where: {
                followerId,
                followingId
            }
        });
        return "Unfollowing successful";
    }
    yield db_1.default.follow.create({
        data: {
            followerId,
            followingId,
        },
    });
    yield (0, notification_1.createNotification)({
        type: "FOLLOW",
        recipientId: Number(followingId),
        actorId: Number(followerId),
    });
    return "Following successful";
});
exports.follow = follow;
