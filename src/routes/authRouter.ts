import express from "express";
import { forgotPassword, resetPassword } from "../controllers/auth";
import { forgotPasswordLimiter } from "../middlewares/rateLimiter";

const router = express.Router();

router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", forgotPasswordLimiter, resetPassword);

export default router;
