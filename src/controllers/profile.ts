import { Request, Response } from "express";
import * as profileServices from "../services/profile";
import { validateCleanContent } from "../services/wordFilter";
import {
  cleanupRequestTempFiles,
  rollbackCloudinaryAssets,
  uploadValidatedMediaToCloudinary,
} from "../middlewares/uploads";

export const updateProfile = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.user;
    const { body } = req;

    await validateCleanContent([body.bio, body.fullname, body.username]);
    await uploadValidatedMediaToCloudinary(req, res);

    const updated = await profileServices.updateProfile(userId, body);
    res.json({
      status: true,
      message: "Profile updated successfully",
      data: updated,
    });
  } catch (error) {
    await rollbackCloudinaryAssets(res);
    const err = error as unknown as Error;
    console.log(err);

    const statusCode = err.message.includes("restricted word") ? 400 : 500;
    res.status(statusCode).json({
      status: false,
      message: err.message,
    });
  } finally {
    await cleanupRequestTempFiles(req);
  }
};

export const getProfile = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.user;
    const profile = await profileServices.getProfile(userId);

    res.json({
      status: true,
      message: "success ambil profile",
      data: profile,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    const statusCode = err.message.includes("restricted word") ? 400 : 500;
    res.status(statusCode).json({
      status: false,
      message: err.message,
    });
  }
};

export const getProfileById = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const profile = await profileServices.getProfileById(+userId);

    res.json({
      status: true,
      message: "success",
      data: profile,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    const statusCode = err.message.includes("restricted word") ? 400 : 500;
    res.status(statusCode).json({
      status: false,
      message: err.message,
    });
  }
};

export const getAllProfileUsers = async (req: Request, res: Response) => {
  try {
    const profile = await profileServices.getAllProfileUsers();

    res.json({
      status: true,
      message: "success",
      data: profile,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    const statusCode = err.message.includes("restricted word") ? 400 : 500;
    res.status(statusCode).json({
      status: false,
      message: err.message,
    });
  }
};
