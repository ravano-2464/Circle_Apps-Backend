import { Request, Response } from "express";
import * as notificationService from "../services/notification";
import {
  getVapidPublicKey as getVapidKey,
  removePushSubscription,
  savePushSubscription,
} from "../libs/webPush";

export const getNotifications = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const data = await notificationService.getNotifications(userId, category);

    res.json({
      status: true,
      message: "success",
      data: data.notifications,
      unreadCount: data.unreadCount,
    });
  } catch (error) {
    const err = error as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const markAsRead = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const notificationId = Number(req.params.id);

    await notificationService.markAsRead(notificationId, userId);

    res.json({
      status: true,
      message: "Notification marked as read",
    });
  } catch (error) {
    const err = error as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const markAllAsRead = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const category = typeof req.query.category === "string" ? req.query.category : req.body?.category;
    await notificationService.markAllAsRead(userId, category);

    res.json({
      status: true,
      message: "All notifications marked as read",
    });
  } catch (error) {
    const err = error as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getVapidPublicKey = (_req: Request, res: Response) => {
  try {
    const publicKey = getVapidKey();
    res.json({ status: true, publicKey });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};

export const subscribePush = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const saved = await savePushSubscription(userId, req.body);
    res.status(201).json({
      status: true,
      message: "Push subscription saved",
      data: saved,
    });
  } catch (error) {
    const err = error as Error;
    const statusCode = err.message.includes("Invalid") ? 400 : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};

export const unsubscribePush = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const endpoint = String(req.body?.endpoint || "");
    await removePushSubscription(userId, endpoint);
    res.json({
      status: true,
      message: "Push subscription removed",
    });
  } catch (error) {
    const err = error as Error;
    const statusCode = err.message.includes("required") ? 400 : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};
