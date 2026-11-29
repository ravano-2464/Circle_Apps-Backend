import { Router } from "express";
import {
  register,
  login,
  getUsers,
  searchUser,
  getUserDetail,
  getUserSuggest,
  check,
  getUserByUsername,
} from "../controllers/user";
import authentication from "../middlewares/authentication";
import { authLimiter } from "../middlewares/rateLimiter";

const userRouter = Router();

userRouter.post("/register", authLimiter, register);
userRouter.post("/login", authLimiter, login);
userRouter.get("/auth/check", authentication, check);
userRouter.get("/users", authentication, getUsers);
userRouter.get("/search-user", searchUser);
userRouter.get("/user-detail/:userId", getUserDetail);
userRouter.get("/user-username/:username", getUserByUsername);
userRouter.get("/user-suggest", authentication, getUserSuggest);

export default userRouter;
