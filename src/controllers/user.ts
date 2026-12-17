import { Request, Response } from "express";
import * as userService from "../services/user"

export const register = async (req: Request, res: Response) => {
  try {
    const { body } = req;
    await userService.register(body);
    res.status(201).json({
      status: true,
      message: "success",
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    const statusCode =
      err.message.includes("permanently banned")
        ? 403
        : err.message === "Username or Email has already exist"
        ? 409
        : err.message
        ? 400
        : 500;

    res.status(statusCode).json({
      status: false,
      message: err.message,
    });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({
        status: false,
        message: "Username and password are required",
      });
    }

    const result = await userService.login(username, password, {
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip,
    });

    if (typeof result === "object" && result.requiresTwoFactor) {
      return res.json({
        status: true,
        requiresTwoFactor: true,
        challengeToken: result.challengeToken,
        message: "2FA verification required",
      });
    }

    res.json({
      status: true,
      message: "success",
      data: result,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    const statusCode =
      err.message.startsWith("Your account is suspended") || err.message.includes("permanently banned")
        ? 403
        : err.message === "User or password is not valid" ? 401 : 500;

    res.status(statusCode).json({
      status: false,
      message: err.message,
    });
  }
};

export const check = async (req: Request, res: Response) => {
  try {
    const loginSession = res.locals.loginSession
    const response = await userService.check(loginSession);

    console.log("ini response", response)

    res.json({
      status: true,
      message: "success",
      data: response
    })
  } catch (error) {
    const err = error as unknown as Error
    console.log(err)

    res.status(500).json({
      status: false,
      message: err.message
    })
  }
}

export const getUsers = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.user;
    const users = await userService.getUsers(userId)

    res.json({
      status: true,
      message: "success",
      data: users
    })
  } catch (error) {
    const err = error as unknown as Error
    console.log(err)

    res.status(500).json({
      status: false,
      message: err.message
    })
  }
}

export const searchUser = async (req: Request, res: Response) => {
  try {
    const { query } = req.query;
    const userId = res.locals.user; 

    const userResult = await userService.searchUsers(query as string, userId);

    res.json({
      status: true,
      message: userResult.length === 0 ? "User not found" : "success",
      data: userResult,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);

    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};

export const getUserDetail = async (req: Request, res: Response) => {
  try{
    const {userId} = req.params

    const userResult = await userService.getUserDetail(+userId)

    res.json({
      status:true,
      message: "success",
      data: userResult
    })
  }catch (error) {
    const err = error as unknown as Error
    console.log(err)

    res.status(500).json({
      status: false,
      message: err.message
    })
  }
}

export const getUserSuggest = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.user;

    const users = await userService.getUserSuggest(userId)

    res.json({
      status: true,
      message: "success",
      data: users
    })
  } catch(error) {
    const err = error as unknown as Error
    console.log(err)

    res.status(500).json({
      status: false,
      message: err.message
    })
  }
  }

export const getUserByUsername = async (req: Request, res: Response) => {
  try {
    const { username } = req.params;
    const user = await userService.getUserByUsername(username);

    if (!user) {
      return res.status(404).json({
        status: false,
        message: "User not found",
      });
    }

    res.json({
      status: true,
      message: "success",
      data: user,
    });
  } catch (error) {
    const err = error as unknown as Error;
    console.log(err);
    res.status(500).json({
      status: false,
      message: err.message,
    });
  }
};
