import { Request, Response } from "express";
import * as messageService from "../services/message";
import { getIO } from "../libs/socket";
import {
  cleanupRequestTempFiles,
  rollbackCloudinaryAssets,
  uploadValidatedMediaToCloudinary,
} from "../middlewares/uploads";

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
    const cursor = req.query.cursor ? Number(req.query.cursor) : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;

    const data = await messageService.getConversation(userId, partnerId, cursor, limit);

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
      nextCursor: data.nextCursor,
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
    const { content } = req.body;
    const files = req.files as { [fieldName: string]: Express.Multer.File[] } | undefined;
    const hasMedia = Boolean((files?.media && files.media.length > 0) || req.body.mediaUrl);

    // Validate block status, recipient, and word filter BEFORE uploading to Cloudinary
    await messageService.validateMessageRequest(senderId, receiverId, content, hasMedia);
    await uploadValidatedMediaToCloudinary(req, res);

    const replyToMessageId = req.body.replyToMessageId ? Number(req.body.replyToMessageId) : undefined;
    const message = await messageService.sendMessage(
      senderId,
      receiverId,
      content,
      req.body.mediaUrl,
      true,
      req.body.clientMessageId,
      replyToMessageId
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
    await rollbackCloudinaryAssets(res);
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
  } finally {
    await cleanupRequestTempFiles(req);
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


export const toggleReaction = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const messageId = Number(req.params.messageId);
    const emoji = String(req.body?.emoji || "");
    const result = await messageService.toggleMessageReaction(userId, messageId, emoji);

    const io = getIO();
    if (io) {
      io.to(`user:${result.senderId}`).emit("message_reaction", result);
      io.to(`user:${result.receiverId}`).emit("message_reaction", result);
    }

    res.json({ status: true, message: "success", data: result });
  } catch (error) {
    const err = error as Error;
    const code = err.message.includes("not found") ? 404 : err.message.includes("access") ? 403 : 400;
    res.status(code).json({ status: false, message: err.message });
  }
};

export const searchMessages = async (req: Request, res: Response) => {
  try {
    const userId = Number(res.locals.user);
    const partnerId = Number(req.params.partnerId);
    const q = String(req.query.q || "");
    const items = await messageService.searchConversationMessages(userId, partnerId, q);
    res.json({ status: true, message: "success", data: items });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ status: false, message: err.message });
  }
};
