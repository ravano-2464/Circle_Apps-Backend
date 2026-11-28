import db from "../db";
import { createNotification } from "./notification";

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