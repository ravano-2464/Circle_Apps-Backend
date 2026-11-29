"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../controllers/auth");
const rateLimiter_1 = require("../middlewares/rateLimiter");
const router = express_1.default.Router();
router.post("/forgot-password", rateLimiter_1.forgotPasswordLimiter, auth_1.forgotPassword);
router.post("/reset-password", rateLimiter_1.forgotPasswordLimiter, auth_1.resetPassword);
exports.default = router;
