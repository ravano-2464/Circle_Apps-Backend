import { Router } from "express";
import authentication from "../middlewares/authentication";
import {
  getNotifications,
  markAllAsRead,
  markAsRead,
} from "../controllers/notification";

const notificationRouter = Router();

notificationRouter.get("/notifications", authentication, getNotifications);
notificationRouter.patch("/notifications/read-all", authentication, markAllAsRead);
notificationRouter.patch("/notifications/:id/read", authentication, markAsRead);

export default notificationRouter;
