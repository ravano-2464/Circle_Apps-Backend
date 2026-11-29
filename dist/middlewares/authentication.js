"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const jwtUtils_1 = require("../utils/jwtUtils");
const authentication = (req, res, next) => {
    try {
        const authorization = req.headers.authorization;
        const token = authorization === null || authorization === void 0 ? void 0 : authorization.split(" ")[1];
        if (!token) {
            return res.status(401).json({ status: false, message: "Unauthorized" });
        }
        const secret = (0, jwtUtils_1.getJwtSecret)();
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        if (!decoded) {
            return res.status(401).json({ status: false, message: "Unauthorized" });
        }
        res.locals.user = decoded.id;
        res.locals.loginSession = decoded;
        next();
    }
    catch (error) {
        const err = error;
        if (err.message === "JWT_SECRET is not configured") {
            console.error(err);
            return res.status(500).json({
                status: false,
                message: err.message,
            });
        }
        return res.status(401).json({
            status: false,
            message: err.message || "Unauthorized",
        });
    }
};
exports.default = authentication;
