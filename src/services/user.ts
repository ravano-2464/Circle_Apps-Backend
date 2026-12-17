import db from "../db";
import * as bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { IRegister } from "../types/app";
import { registerValidation } from "../libs/validation/register";
import { getJwtSecret } from "../utils/jwtUtils";
import { validateCleanContent } from "./wordFilter";
import { getBlockedUserIds } from "./moderation";
import { issueEmailVerification } from "./emailVerification";
import { createUserSession } from "./session";

export const register = async (payload: IRegister) => {
  const { error, value } = registerValidation.validate(payload);
  if (error) {
    throw new Error(error.details[0].message);
  }

  await validateCleanContent([value.username, value.fullname]);

  if (typeof db?.bannedEmail?.findFirst === "function") {
    const isBanned = await db.bannedEmail.findFirst({
      where: {
        email: {
          equals: value.email.trim(),
          mode: "insensitive",
        },
      },
    });
    if (isBanned) {
      throw new Error(
        "This email has been permanently banned and cannot be used to register"
      );
    }
  }

  const isExist = await db.user.findFirst({
    where: {
      OR: [{ username: value.username }, { email: value.email }],
    },
  });

  if (isExist) {
    throw new Error("Username or Email has already exist");
  }

  const hashedPassword = await bcrypt.hash(value.password, 10);

  value.password = hashedPassword;

  const user = await db.user.create({
    data: {
      ...value,
    },
  });

  const profile = await db.profile.create({
    data: {
      userId: user.id,
    },
  });

  await issueEmailVerification(user.id, user.email);

  return { user, profile };
};

export const login = async (
  username: string,
  password: string,
  meta?: { userAgent?: string; ipAddress?: string }
): Promise<string | { requiresTwoFactor: true; challengeToken: string }> => {
  const user = await db.user.findFirst({
    where: {
      OR: [{ username }, { email: username }],
    },
  });

  if (!user) {
    throw new Error("User or password is not valid");
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    throw new Error("User or password is not valid");
  }

  if (user.status === "BANNED") {
    throw new Error("This account has been permanently banned");
  }

  if (user.suspendedUntil && user.suspendedUntil > new Date()) {
    const reasonSuffix = user.suspendReason
      ? ` (Reason: ${user.suspendReason})`
      : "";
    throw new Error(
      `Your account is suspended until ${user.suspendedUntil.toISOString()}${reasonSuffix}`
    );
  }

  if (user.status === "DEACTIVATED") {
    await db.user.update({
      where: { id: user.id },
      data: { status: "ACTIVE", deactivatedAt: null },
    });
  }

  if (user.twoFactorEnabled) {
    const challengeToken = jwt.sign(
      { id: user.id, purpose: "2fa_challenge" },
      getJwtSecret(),
      { expiresIn: "5m" }
    );
    return { requiresTwoFactor: true, challengeToken };
  }

  const token = jwt.sign(
    { id: user.id, tokenVersion: user.tokenVersion ?? 0 },
    getJwtSecret(),
    { expiresIn: "1d" }
  );

  await createUserSession({
    userId: user.id,
    token,
    userAgent: meta?.userAgent,
    ipAddress: meta?.ipAddress,
  });

  return token;
};

export const check = async (reqbody: { id: number }) => {
  await db.user.findFirst({
    where: {
      id: reqbody.id
    }
  })
}

export const getUsers = async (userId: number) => {
  return await db.user.findMany({
    where: {
      status: "ACTIVE",
      NOT: {
        id: userId,
      },
    },
    include: {
      follower: true,
      following: true,
      profile: {
        select: {
          avatar: true,
        },
      },
    },
  });
};

// export const getUser = async () => {
//   return await db.user.findFirst({
//     where: {
//       id: 1,
//     },
//   });
// };

export const searchUsers = async (query: string, userId?: number) => {
  const trimmed = (query || "").trim();
  if (!trimmed) {
    return [];
  }

  const blockedIds = await getBlockedUserIds(userId);
  const excludedIds = Array.from(
    new Set([...(userId ? [userId] : []), ...blockedIds])
  );

  return await db.user.findMany({
    where: {
      status: "ACTIVE",
      AND: [
        ...(excludedIds.length > 0
          ? [
              {
                id: {
                  notIn: excludedIds,
                },
              },
            ]
          : []),
        {
          OR: [
            {
              username: {
                contains: trimmed,
                mode: "insensitive",
              },
            },
            {
              fullname: {
                contains: trimmed,
                mode: "insensitive",
              },
            },
          ],
        },
      ],
    },
    include: {
      profile: {
        select: {
          avatar: true,
        },
      },
    },
  });
};

export const getUserDetail = async (userId: number) => {
  return await db.user.findFirst({
    where: {
      id: userId,
      status: "ACTIVE",
    },
    include: {
      profile: {
        select: {
          avatar: true,
          cover: true,
        },
      },
      follower: true,
      following: true,
    },
  });
};

export const getUserSuggest = async (userId: number) => {
  const blockedIds = await getBlockedUserIds(userId);
  const excludedIds = Array.from(new Set([userId, ...blockedIds]));

  return await db.user.findMany({
    take: 4,
    select: {
      id: true,
      fullname: true,
      username: true,
      profile: {
        select: {
          avatar: true,
          cover: true,
          bio: true,
        },
      },
    },
    where: {
      status: "ACTIVE",
      id: {
        notIn: excludedIds,
      },
      following: {
        none: {
          followerId: userId,
        },
      },
    },
  });
};

export const getUserByUsername = async (username: string) => {
  return await db.user.findFirst({
    where: {
      status: "ACTIVE",
      username: {
        equals: username,
        mode: "insensitive",
      },
    },
    select: {
      id: true,
      username: true,
      fullname: true,
    },
  });
};
