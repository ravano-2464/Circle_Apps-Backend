import db from "../db";

export const pollInclude = {
  options: {
    orderBy: { id: "asc" as const },
    include: {
      _count: {
        select: { votes: true },
      },
    },
  },
  votes: {
    select: {
      userId: true,
      optionId: true,
    },
  },
};

export const parsePollInput = (
  rawOptions?: unknown,
  rawDurationHours?: unknown
): { options: string[]; durationHours: number } | null => {
  if (!rawOptions) return null;

  let parsed: unknown = rawOptions;
  if (typeof rawOptions === "string") {
    try {
      parsed = JSON.parse(rawOptions);
    } catch {
      return null;
    }
  }

  if (!Array.isArray(parsed)) return null;

  const options = parsed
    .map((item) => String(item ?? "").trim())
    .filter(Boolean)
    .slice(0, 4);

  if (options.length < 2) {
    throw new Error("Poll must have at least 2 options");
  }

  const parsedDuration = Number(rawDurationHours);
  const durationHours =
    Number.isFinite(parsedDuration) && parsedDuration > 0
      ? Math.min(168, Math.max(1, parsedDuration))
      : 24;

  return { options, durationHours };
};

export const voteOnPoll = async (
  userId: number,
  pollId: number,
  optionId: number
) => {
  if (!pollId || !optionId) {
    throw new Error("pollId and optionId are required");
  }

  const poll = await db.poll.findUnique({
    where: { id: pollId },
    include: {
      options: {
        select: { id: true },
      },
    },
  });

  if (!poll) {
    throw new Error("Poll not found");
  }

  if (new Date() > poll.expiresAt) {
    throw new Error("Poll has ended");
  }

  const validOption = poll.options.some((opt) => opt.id === optionId);
  if (!validOption) {
    throw new Error("Invalid poll option");
  }

  const existingVote = await db.pollVote.findUnique({
    where: {
      pollId_userId: {
        pollId,
        userId,
      },
    },
  });

  if (existingVote) {
    throw new Error("You have already voted on this poll");
  }

  await db.pollVote.create({
    data: {
      pollId,
      optionId,
      userId,
    },
  });

  return await db.poll.findUnique({
    where: { id: pollId },
    include: pollInclude,
  });
};
