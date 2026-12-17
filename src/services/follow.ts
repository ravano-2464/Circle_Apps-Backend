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