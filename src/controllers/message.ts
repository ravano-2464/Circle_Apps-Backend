import { Request, Response } from "express";
import * as messageService from "../services/message";
import { getIO } from "../libs/socket";

export const getConversations = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const data = await messageService.getConversationsList(userId);

    res.json({
      status: true,
      message: "success",
      data: data.conversations,
      totalUnread: data.totalUnread,
    });
  } catch (error) {
    const err = error as Error;
    console.log(err);
    res.status(500).json({ status: false, message: err.message });
  }
};

export const getMessagesWithUser = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const partnerId = Number(req.params.partnerId);

    const data = await messageService.getConversation(userId, partnerId);

    if (data.readAt) {
      const io = getIO();
      if (io) {
        io.to(`user:${partnerId}`).emit("messages_read", {
          readerId: userId,
          partnerId,
          readAt: data.readAt,
        });
      }
    }

    res.json({
      status: true,
      message: "success",
      partner: data.partner,
      data: data.messages,
    });
  } catch (error) {
    const err = error as Error;
    console.log(err);
    res.status(500).json({ status: false, message: err.message });
  }
};

export const sendMessage = async (req: Request, res: Response) => {
  try {
    const senderId = Number(res.locals.user);
    const receiverId = Number(req.body.receiverId);
    const { content, mediaUrl } = req.body;

    const message = await messageService.sendMessage(
      senderId,
      receiverId,
      content,
      mediaUrl
    );

    const io = getIO();
    if (io) {
      io.to(`user:${receiverId}`).emit("receive_message", message);
      io.to(`user:${senderId}`).emit("receive_message", message);
    }

    res.json({
      status: true,
      message: "Message sent",
      data: message,
    });
  } catch (error) {
    const err = error as Error;
    console.log(err);
    const statusCode =
      err.message === "Recipient not found"
        ? 404
        : err.message.includes("blocked")
        ? 403
        : err.message.includes("required") || err.message.includes("yourself") || err.message.includes("restricted word")
        ? 400
        : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};

export const deleteMessage = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const messageId = Number(req.params.messageId);

    const deleted = await messageService.deleteMessage(userId, messageId);

    const io = getIO();
    if (io) {
      const payload = {
        messageId: deleted.id,
        senderId: deleted.senderId,
        receiverId: deleted.receiverId,
      };
      io.to(`user:${deleted.receiverId}`).emit("message_deleted", payload);
      io.to(`user:${deleted.senderId}`).emit("message_deleted", payload);
    }

    res.json({
      status: true,
      message: "Message deleted",
      data: { id: deleted.id },
    });
  } catch (error) {
    const err = error as Error;
    const statusCode =
      err.message === "Message not found"
        ? 404
        : err.message.includes("only delete")
        ? 403
        : 500;
    res.status(statusCode).json({ status: false, message: err.message });
  }
};
