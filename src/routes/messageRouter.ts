import { Router } from "express";
import authentication from "../middlewares/authentication";
import {
  getConversations,
  getMessagesWithUser,
  sendMessage,
} from "../controllers/message";

const messageRouter = Router();

messageRouter.get("/messages/conversations", authentication, getConversations);
messageRouter.get("/messages/:partnerId", authentication, getMessagesWithUser);
messageRouter.post("/messages", authentication, sendMessage);

export default messageRouter;
