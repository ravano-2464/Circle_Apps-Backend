import * as bcrypt from "bcrypt";
import { ReplyPermission } from "@prisma/client";
import db from "../db";
import { disconnectUserSockets } from "../libs/socket";
import { decryptTotpSecret, hashRecoveryCode, verifyTotpCode } from "../utils/totp";

export interface IPrivacySettingsUpdate {
  isPrivate?: boolean;
  defaultReplyPermission?: ReplyPermission;
  hideOnlineStatus?: boolean;
  disableReadReceipts?: boolean;
}

export const getPrivacySettings = async (userId: number) => {
  return db.user.findUnique({
    where: { id: userId },
    select: {
      isPrivate: true,
      defaultReplyPermission: true,
      hideOnlineStatus: true,
      disableReadReceipts: true,
      twoFactorEnabled: true,
      emailVerifiedAt: true,
      status: true,
    },
  });
};

export const updatePrivacySettings = async (
  userId: number,
  input: IPrivacySettingsUpdate
) => {
  const data: IPrivacySettingsUpdate = {};
  if (typeof input.isPrivate === "boolean") data.isPrivate = input.isPrivate;
  if (
    input.defaultReplyPermission &&
    ["EVERYONE", "FOLLOWING", "MENTIONED_ONLY"].includes(
      input.defaultReplyPermission
    )
  ) {
    data.defaultReplyPermission = input.defaultReplyPermission;
  }
  if (typeof input.hideOnlineStatus === "boolean") {
    data.hideOnlineStatus = input.hideOnlineStatus;
  }
  if (typeof input.disableReadReceipts === "boolean") {
    data.disableReadReceipts = input.disableReadReceipts;
  }

  return db.user.update({
    where: { id: userId },
    data,
    select: {
      isPrivate: true,
      defaultReplyPermission: true,
      hideOnlineStatus: true,
      disableReadReceipts: true,
    },
  });
};

export const listPendingFollowRequests = async (userId: number) => {
  return db.followRequest.findMany({
    where: { targetId: userId, status: "PENDING" },
    orderBy: { createdAt: "desc" },
    include: {
      requester: {
        select: {
          id: true,
          username: true,
          fullname: true,
          profile: { select: { avatar: true, bio: true } },
        },
      },
    },
  });
};

export const respondToFollowRequest = async (
  userId: number,
  requestId: number,
  action: "ACCEPT" | "REJECT"
) => {
  const reqRecord = await db.followRequest.findFirst({
    where: { id: requestId, targetId: userId, status: "PENDING" },
  });

  if (!reqRecord) {
    throw new Error("Follow request not found");
  }

  if (action === "REJECT") {
    return db.followRequest.update({
      where: { id: requestId },
      data: { status: "REJECTED" },
    });
  }

  await db.$transaction(async (tx) => {
    await tx.followRequest.update({
      where: { id: requestId },
      data: { status: "ACCEPTED" },
    });

    const existingFollow = await tx.follow.findFirst({
      where: {
        followerId: reqRecord.requesterId,
        followingId: reqRecord.targetId,
      },
    });
    if (!existingFollow) {
      await tx.follow.create({
        data: {
          followerId: reqRecord.requesterId,
          followingId: reqRecord.targetId,
        },
      });
    }
  });

  return { id: requestId, status: "ACCEPTED" };
};

const verifyUserPasswordAnd2FA = async (
  userId: number,
  password: string,
  totpCode?: string
) => {
  if (!password) {
    throw new Error("Password is required");
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      password: true,
      twoFactorEnabled: true,
      twoFactorSecretEncrypted: true,
      twoFactorBackupCodes: true,
    },
  });

  if (!user) {
    throw new Error("User not found");
  }

  const passwordMatch = await bcrypt.compare(password, user.password);
  if (!passwordMatch) {
    throw new Error("Current password is incorrect");
  }

  if (user.twoFactorEnabled) {
    if (!totpCode) {
      throw new Error("2FA verification code is required");
    }
    const plainSecret = user.twoFactorSecretEncrypted
      ? decryptTotpSecret(user.twoFactorSecretEncrypted)
      : "";
    const totpValid = plainSecret ? verifyTotpCode(plainSecret, totpCode) : false;
    const backupHash = hashRecoveryCode(totpCode);
    const backupValid = user.twoFactorBackupCodes.includes(backupHash);

    if (!totpValid && !backupValid) {
      throw new Error("Invalid 2FA verification code");
    }
  }
};

export const deactivateSelfAccount = async (
  userId: number,
  password: string,
  totpCode?: string
) => {
  await verifyUserPasswordAnd2FA(userId, password, totpCode);

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        status: "DEACTIVATED",
        deactivatedAt: new Date(),
        tokenVersion: { increment: 1 },
      },
    });
    await tx.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });

  disconnectUserSockets(userId);
};

export const deleteSelfAccount = async (
  userId: number,
  password: string,
  totpCode?: string
) => {
  await verifyUserPasswordAnd2FA(userId, password, totpCode);

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        status: "BANNED",
        bannedAt: new Date(),
        tokenVersion: { increment: 1 },
        password: "[DELETED]",
        fullname: "Deleted User",
        username: `deleted_${userId}_${Date.now()}`,
        email: `deleted_${userId}_${Date.now()}@deleted.local`,
        twoFactorEnabled: false,
        twoFactorSecretEncrypted: null,
        twoFactorBackupCodes: [],
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        emailVerificationTokenHash: null,
        emailVerificationExpiresAt: null,
      },
    });
    await tx.profile.updateMany({
      where: { userId },
      data: { bio: null, avatar: null, cover: null },
    });
    await tx.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.pushSubscription.deleteMany({
      where: { userId },
    });
  });

  disconnectUserSockets(userId);
};

export const exportUserData = async (userId: number) => {
  const [user, threads, bookmarks, followers, following, messages] =
    await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          username: true,
          fullname: true,
          email: true,
          role: true,
          status: true,
          emailVerifiedAt: true,
          isPrivate: true,
          defaultReplyPermission: true,
          hideOnlineStatus: true,
          disableReadReceipts: true,
          lastSeen: true,
          profile: {
            select: {
              avatar: true,
              cover: true,
              bio: true,
            },
          },
        },
      }),
      db.thread.findMany({
        where: { userId },
        orderBy: { create: "desc" },
        select: {
          id: true,
          content: true,
          threadId: true,
          repostOfId: true,
          isEdited: true,
          isPinned: true,
          replyPermission: true,
          create: true,
          image: { select: { image: true, mediaType: true } },
        },
      }),
      db.bookmark.findMany({
        where: { userId },
        select: {
          threadId: true,
          createdAt: true,
        },
      }),
      db.follow.findMany({
        where: { followingId: userId },
        select: {
          follower: { select: { id: true, username: true, fullname: true } },
        },
      }),
      db.follow.findMany({
        where: { followerId: userId },
        select: {
          following: { select: { id: true, username: true, fullname: true } },
        },
      }),
      db.message.findMany({
        where: {
          OR: [{ senderId: userId }, { receiverId: userId }],
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          senderId: true,
          receiverId: true,
          content: true,
          mediaUrl: true,
          createdAt: true,
        },
      }),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    account: user,
    threads,
    bookmarks,
    followers: followers.map((f) => f.follower),
    following: following.map((f) => f.following),
    messages,
  };
};
