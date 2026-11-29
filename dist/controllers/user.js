"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUserByUsername = exports.getUserSuggest = exports.getUserDetail = exports.searchUser = exports.getUsers = exports.check = exports.login = exports.register = void 0;
const userService = __importStar(require("../services/user"));
const register = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { body } = req;
        yield userService.register(body);
        res.status(201).json({
            status: true,
            message: "success",
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        const statusCode = err.message === "Username or Email has already exist"
            ? 409
            : err.message
                ? 400
                : 500;
        res.status(statusCode).json({
            status: false,
            message: err.message,
        });
    }
});
exports.register = register;
const login = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({
                status: false,
                message: "Username and password are required",
            });
        }
        const token = yield userService.login(username, password);
        res.json({
            status: true,
            message: "success",
            data: token,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        const statusCode = err.message === "User or password is not valid" ? 401 : 500;
        res.status(statusCode).json({
            status: false,
            message: err.message,
        });
    }
});
exports.login = login;
const check = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const loginSession = res.locals.loginSession;
        const response = yield userService.check(loginSession);
        console.log("ini response", response);
        res.json({
            status: true,
            message: "success",
            data: response
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message
        });
    }
});
exports.check = check;
const getUsers = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = res.locals.user;
        const users = yield userService.getUsers(userId);
        res.json({
            status: true,
            message: "success",
            data: users
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message
        });
    }
});
exports.getUsers = getUsers;
const searchUser = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { query } = req.query;
        const userId = res.locals.user;
        const userResult = yield userService.searchUsers(query, userId);
        res.json({
            status: true,
            message: userResult.length === 0 ? "User not found" : "success",
            data: userResult,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.searchUser = searchUser;
const getUserDetail = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { userId } = req.params;
        const userResult = yield userService.getUserDetail(+userId);
        res.json({
            status: true,
            message: "success",
            data: userResult
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message
        });
    }
});
exports.getUserDetail = getUserDetail;
const getUserSuggest = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const userId = res.locals.user;
        const users = yield userService.getUserSuggest(userId);
        res.json({
            status: true,
            message: "success",
            data: users
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message
        });
    }
});
exports.getUserSuggest = getUserSuggest;
const getUserByUsername = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { username } = req.params;
        const user = yield userService.getUserByUsername(username);
        if (!user) {
            return res.status(404).json({
                status: false,
                message: "User not found",
            });
        }
        res.json({
            status: true,
            message: "success",
            data: user,
        });
    }
    catch (error) {
        const err = error;
        console.log(err);
        res.status(500).json({
            status: false,
            message: err.message,
        });
    }
});
exports.getUserByUsername = getUserByUsername;
