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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const dotenv = __importStar(require("dotenv"));
const db_1 = __importDefault(require("./db"));
const routes_1 = __importDefault(require("./routes"));
const path_1 = __importDefault(require("path"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const rateLimiter_1 = require("./middlewares/rateLimiter");
const pg_1 = __importDefault(require("pg"));
const serverMonitor_1 = require("./services/serverMonitor");
const dashboard_1 = require("./views/dashboard");
const socket_1 = require("./libs/socket");
dotenv.config();
const PORT = process.env.PORT || 3000;
const app = (0, express_1.default)();
app.use(express_1.default.json());
app.use(express_1.default.urlencoded({ extended: true }));
app.use((0, helmet_1.default)({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use((0, cors_1.default)());
app.use(rateLimiter_1.apiLimiter);
app.use(serverMonitor_1.requestMonitorMiddleware);
app.use("/uploads", express_1.default.static(path_1.default.join(__dirname, "src/uploads")));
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
const server = http_1.default.createServer(app);
(0, socket_1.initSocket)(server);
server.listen(PORT, () => __awaiter(void 0, void 0, void 0, function* () {
    yield db_1.default.$connect();
    console.log(`Server is running on port: ${PORT}`);
}));
const { Pool } = pg_1.default;
const pool = new Pool({
    connectionString: process.env.POSTGRES_URL,
});
module.exports = pool;
