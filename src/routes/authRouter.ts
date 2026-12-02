import express from "express";
import {
  changePassword,
  forgotPassword,
  resetPassword,
} from "../controllers/auth";
import authentication from "../middlewares/authentication";
import { forgotPasswordLimiter } from "../middlewares/rateLimiter";

const router = express.Router();

router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", forgotPasswordLimiter, resetPassword);
router.patch("/auth/change-password", authentication, changePassword);

export default router;
