import { Request, Response } from "express";
import * as notificationService from "../services/notification";

export const getNotifications = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const data = await notificationService.getNotifications(userId);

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
    await notificationService.markAllAsRead(userId);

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
