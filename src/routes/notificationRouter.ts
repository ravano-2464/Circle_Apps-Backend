import { Router } from "express";
import authentication from "../middlewares/authentication";
import {
  getNotifications,
  getVapidPublicKey,
  markAllAsRead,
  markAsRead,
  subscribePush,
  unsubscribePush,
} from "../controllers/notification";

const notificationRouter = Router();

notificationRouter.get("/notifications", authentication, getNotifications);
notificationRouter.patch("/notifications/read-all", authentication, markAllAsRead);
notificationRouter.patch("/notifications/:id/read", authentication, markAsRead);
notificationRouter.get("/push/vapid-public-key", getVapidPublicKey);
notificationRouter.post("/push/subscribe", authentication, subscribePush);
notificationRouter.delete("/push/unsubscribe", authentication, unsubscribePush);

export default notificationRouter;
