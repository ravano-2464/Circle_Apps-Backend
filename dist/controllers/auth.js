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
const email_1 = require("../services/email");
const jwtutils_1 = require("../utils/jwtutils");
const users = [
    { email: "user@example.com", password: "123456" },
]; // Dummy data
const forgotPassword = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { email } = req.body;
    const user = users.find((u) => u.email === email);
    if (!user) {
        return res.status(404).json({ message: "Email not registered" });
    }
    const token = jsonwebtoken_1.default.sign({ email }, process.env.JWT_SECRET, {
        expiresIn: "15m",
    });
    yield (0, email_1.sendResetPasswordEmail)(email, token);
    res.status(200).json({ message: "Reset password instructions sent to email" });
});
exports.forgotPassword = forgotPassword;
const resetPassword = (req, res) => {
    const { token, newPassword } = req.body;
    try {
        const decoded = (0, jwtutils_1.verifyToken)(token);
        const user = users.find((u) => u.email === decoded.email);
        if (!user) {
            return res.status(404).json({ message: "Invalid token" });
        }
        user.password = (0, jwtutils_1.hashPassword)(newPassword);
        res.status(200).json({ message: "Password reset successfully" });
    }
    catch (error) {
        res.status(400).json({ message: "Invalid or expired token" });
    }
};
exports.resetPassword = resetPassword;
