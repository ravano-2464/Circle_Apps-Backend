import db from "../db";
import { createNotification } from "./notification";
import { isBlockedBetween } from "./moderation";

export const follow = async (followerId: number, followingId: number) => {
  const existingFollow = await db.follow.findFirst({
    where: {
      followerId,
      followingId
    }
  })

  if(existingFollow) {
    await db.follow.deleteMany({
      where: {
        followerId,
        followingId
      }
    })

    return "Unfollowing successful"
  }

  if (typeof db?.userBlock?.findFirst === "function") {
    const blocked = await isBlockedBetween(followerId, followingId);
    if (blocked) {
      throw new Error("Cannot follow a blocked user");
    }
  }

  if (typeof db?.user?.findUnique === "function") {
    const targetUser = await db.user.findUnique({
      where: { id: followingId },
      select: { isPrivate: true },
    });

    if (targetUser?.isPrivate && typeof db?.followRequest?.findUnique === "function") {
      const existingReq = await db.followRequest.findUnique({
        where: {
          requesterId_targetId: {
            requesterId: followerId,
            targetId: followingId,
          },
        },
      });

      if (existingReq && existingReq.status === "PENDING") {
        await db.followRequest.delete({ where: { id: existingReq.id } });
        return "Follow request cancelled";
      }

      await db.followRequest.upsert({
        where: {
          requesterId_targetId: {
            requesterId: followerId,
            targetId: followingId,
          },
        },
        update: { status: "PENDING" },
        create: {
          requesterId: followerId,
          targetId: followingId,
          status: "PENDING",
        },
      });

      await createNotification({
        type: "FOLLOW_REQUEST",
        recipientId: Number(followingId),
        actorId: Number(followerId),
      });

      return "Follow request sent";
    }
  }

  await db.follow.create({
    data: {
      followerId,
      followingId,
    },
  });

  await createNotification({
    type: "FOLLOW",
    recipientId: Number(followingId),
    actorId: Number(followerId),
  });

  return "Following successful";
}