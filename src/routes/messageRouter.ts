import { Router } from "express";
import authentication from "../middlewares/authentication";
import multerMiddleware from "../middlewares/uploads";
import {
  deleteMessage,
  getConversations,
  getMessagesWithUser,
  sendMessage,
} from "../controllers/message";

const messageRouter = Router();

messageRouter.get("/messages/conversations", authentication, getConversations);
messageRouter.get("/messages/:partnerId", authentication, getMessagesWithUser);
messageRouter.post("/messages", authentication, multerMiddleware(), sendMessage);
messageRouter.delete("/messages/:messageId", authentication, deleteMessage);

export default messageRouter;
