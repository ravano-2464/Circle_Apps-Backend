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
exports.createApp = void 0;
const express_1 = __importDefault(require("express"));
const path_1 = __importDefault(require("path"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const routes_1 = __importDefault(require("./routes"));
const rateLimiter_1 = require("./middlewares/rateLimiter");
const serverMonitor_1 = require("./services/serverMonitor");
const dashboard_1 = require("./views/dashboard");
const createApp = () => {
    const app = (0, express_1.default)();
    app.use(express_1.default.json());
    app.use(express_1.default.urlencoded({ extended: true }));
    app.use((0, helmet_1.default)({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
    app.use((0, cors_1.default)());
    app.use(rateLimiter_1.apiLimiter);
    app.use(serverMonitor_1.requestMonitorMiddleware);
    app.use("/uploads", express_1.default.static(path_1.default.join(__dirname, "uploads")));
    app.get("/", (_req, res) => {
        res.type("html").send((0, dashboard_1.renderServerDashboardHtml)());
    });
    app.get("/favicon.ico", (_req, res) => {
        res.sendFile(path_1.default.resolve(__dirname, "assets/circle.png"));
    });
    app.get("/favicon.png", (_req, res) => {
        res.sendFile(path_1.default.resolve(__dirname, "assets/circle.png"));
    });
    app.get("/api/server-stats", (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
        const snapshot = yield (0, serverMonitor_1.getServerSnapshot)();
        res.json(snapshot);
    }));
    app.get("/api/server-stats/stream", (req, res) => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        (_a = res.flushHeaders) === null || _a === void 0 ? void 0 : _a.call(res);
        const sendEvent = (eventName) => __awaiter(void 0, void 0, void 0, function* () {
            const snapshot = yield (0, serverMonitor_1.getServerSnapshot)();
            res.write(`event: ${eventName}\n`);
            res.write(`data: ${JSON.stringify(snapshot)}\n\n`);
        });
        yield sendEvent("snapshot");
        const onRequest = () => {
            void sendEvent("request");
        };
        serverMonitor_1.monitorEmitter.on("request", onRequest);
        const heartbeat = setInterval(() => {
            void sendEvent("snapshot");
        }, 2000);
        req.on("close", () => {
            serverMonitor_1.monitorEmitter.off("request", onRequest);
            clearInterval(heartbeat);
        });
    }));
    app.use(routes_1.default);
    return app;
};
exports.createApp = createApp;
