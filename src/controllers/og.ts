import { Request, Response } from "express";
import db from "../db";

const escapeHtml = (str: string): string =>
  str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const renderOgHtml = (params: {
  title: string;
  description: string;
  image?: string | null;
  url: string;
}) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(params.title)}</title>
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeHtml(params.title)}" />
  <meta property="og:description" content="${escapeHtml(params.description)}" />
  <meta property="og:url" content="${escapeHtml(params.url)}" />
  ${params.image ? `<meta property="og:image" content="${escapeHtml(params.image)}" />` : ""}
  <meta name="twitter:card" content="${params.image ? "summary_large_image" : "summary"}" />
  <meta name="twitter:title" content="${escapeHtml(params.title)}" />
  <meta name="twitter:description" content="${escapeHtml(params.description)}" />
  ${params.image ? `<meta name="twitter:image" content="${escapeHtml(params.image)}" />` : ""}
</head>
<body>
  <p><a href="${escapeHtml(params.url)}">${escapeHtml(params.title)}</a></p>
</body>
</html>`;

export const getThreadOgMeta = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const thread = await db.thread.findUnique({
      where: { id },
      select: {
        id: true,
        content: true,
        status: true,
        isSensitive: true,
        author: {
          select: {
            username: true,
            fullname: true,
            isPrivate: true,
            status: true,
          },
        },
        image: {
          take: 1,
          select: { image: true, mediaType: true },
        },
      },
    });

    if (
      !thread ||
      thread.status !== "PUBLISHED" ||
      thread.author.status !== "ACTIVE" ||
      thread.author.isPrivate
    ) {
      return res.status(404).send(
        renderOgHtml({
          title: "Circle App",
          description: "Join the conversation on Circle App.",
          url: frontendUrl,
        })
      );
    }

    const title = `${thread.author.fullname} (@${thread.author.username}) on Circle`;
    const description = thread.isSensitive
      ? "Sensitive content — open Circle App to view."
      : (thread.content || "Shared a post on Circle App").slice(0, 160);
    const firstMedia =
      !thread.isSensitive && thread.image?.[0]?.mediaType === "IMAGE"
        ? thread.image[0].image
        : null;

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(
      renderOgHtml({
        title,
        description,
        image: firstMedia,
        url: `${frontendUrl}/detail/${thread.id}`,
      })
    );
  } catch {
    return res.status(500).send("Error generating Open Graph metadata");
  }
};

export const getUserOgMeta = async (req: Request, res: Response) => {
  try {
    const username = String(req.params.username || "").trim();
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const user = await db.user.findFirst({
      where: {
        username: { equals: username, mode: "insensitive" },
        status: "ACTIVE",
      },
      select: {
        username: true,
        fullname: true,
        isPrivate: true,
        profile: { select: { bio: true, avatar: true } },
      },
    });

    if (!user) {
      return res.status(404).send(
        renderOgHtml({
          title: "Circle App",
          description: "User profile on Circle App.",
          url: frontendUrl,
        })
      );
    }

    const title = `${user.fullname} (@${user.username}) • Circle`;
    const description = user.isPrivate
      ? "Private account on Circle App."
      : user.profile?.bio || `Follow @${user.username} on Circle App.`;

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(
      renderOgHtml({
        title,
        description,
        image: user.isPrivate ? null : user.profile?.avatar,
        url: `${frontendUrl}/${user.username}`,
      })
    );
  } catch {
    return res.status(500).send("Error generating Open Graph metadata");
  }
};
