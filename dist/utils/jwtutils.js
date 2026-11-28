"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPassword = exports.verifyToken = exports.getJwtSecret = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const bcrypt_1 = __importDefault(require("bcrypt"));
const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET || process.env.SECRET_KEY;
    if (!secret) {
        throw new Error("JWT_SECRET is not configured");
    }
    return secret;
};
exports.getJwtSecret = getJwtSecret;
const verifyToken = (token) => {
    return jsonwebtoken_1.default.verify(token, (0, exports.getJwtSecret)());
};
exports.verifyToken = verifyToken;
const hashPassword = (password) => {
    return bcrypt_1.default.hashSync(password, 10);
};
exports.hashPassword = hashPassword;
