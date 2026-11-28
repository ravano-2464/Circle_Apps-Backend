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
exports.resetPassword = exports.forgotPassword = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = __importDefault(require("../db"));
const email_1 = require("../services/email");
const jwtUtils_1 = require("../utils/jwtUtils");
const forgotPassword = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ status: false, message: "Email is required" });
        }
        const user = yield db_1.default.user.findUnique({
            where: { email },
        });
        if (!user) {
            return res.status(404).json({ status: false, message: "Email not registered" });
        }
        const token = jsonwebtoken_1.default.sign({ email: user.email }, (0, jwtUtils_1.getJwtSecret)(), {
            expiresIn: "15m",
        });
        yield (0, email_1.sendResetPasswordEmail)(user.email, token);
        return res.status(200).json({
            status: true,
            message: "Reset password instructions sent to email",
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        return res.status(500).json({ status: false, message: err.message });
    }
});
exports.forgotPassword = forgotPassword;
const resetPassword = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { token, newPassword } = req.body;
        if (!token || !newPassword) {
            return res.status(400).json({
                status: false,
                message: "Token and newPassword are required",
            });
        }
        const decoded = (0, jwtUtils_1.verifyToken)(token);
        if (!(decoded === null || decoded === void 0 ? void 0 : decoded.email)) {
            return res.status(400).json({ status: false, message: "Invalid token" });
        }
        const user = yield db_1.default.user.findUnique({
            where: { email: decoded.email },
        });
        if (!user) {
            return res.status(404).json({ status: false, message: "User not found" });
        }
        const hashedPassword = (0, jwtUtils_1.hashPassword)(newPassword);
        yield db_1.default.user.update({
            where: { id: user.id },
            data: { password: hashedPassword },
        });
        return res.status(200).json({
            status: true,
            message: "Password reset successfully",
        });
    }
    catch (error) {
        return res.status(400).json({
            status: false,
            message: "Invalid or expired token",
        });
    }
});
exports.resetPassword = resetPassword;
