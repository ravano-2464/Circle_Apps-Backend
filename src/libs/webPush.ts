import webpush from "web-push";
import db from "../db";

let configured = false;
let cachedPublicKey = "";

const ensureConfigured = () => {
  if (configured) return;

  let publicKey = process.env.VAPID_PUBLIC_KEY || "";
  let privateKey = process.env.VAPID_PRIVATE_KEY || "";
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@circleapp.local";

  if (!publicKey || !privateKey) {
    const generated = webpush.generateVAPIDKeys();
    publicKey = generated.publicKey;
    privateKey = generated.privateKey;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  cachedPublicKey = publicKey;
  configured = true;
};

export const getVapidPublicKey = () => {
  ensureConfigured();
  return cachedPublicKey;
};

export interface IPushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export const savePushSubscription = async (
  userId: number,
  subscription: IPushSubscriptionInput
) => {
  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    throw new Error("Invalid push subscription payload");
  }

  return db.pushSubscription.upsert({
    where: { endpoint: subscription.endpoint },
    update: {
      userId,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
    create: {
      userId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
  });
};

export const removePushSubscription = async (
  userId: number,
  endpoint: string
) => {
  if (!endpoint) {
    throw new Error("Endpoint is required");
  }

  return db.pushSubscription.deleteMany({
    where: { userId, endpoint },
  });
};

export interface IPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export const sendPushToUser = async (
  userId: number,
  payload: IPushPayload
) => {
  try {
    if (typeof db?.pushSubscription?.findMany !== "function") {
      return;
    }

    ensureConfigured();

    const subscriptions = await db.pushSubscription.findMany({
      where: { userId },
    });

    if (!subscriptions || subscriptions.length === 0) return;

    const message = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || "/notifications",
      tag: payload.tag || "circle-notification",
    });

    await Promise.allSettled(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            message
          );
        } catch (err) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await db.pushSubscription
              .delete({ where: { id: sub.id } })
              .catch(() => {});
          }
        }
      })
    );
  } catch (error) {
    console.error("Failed to send push notification:", error);
  }
};
