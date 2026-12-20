import "server-only";
import { after } from "next/server";
import webpush from "web-push";
import { db } from "@/lib/db";

export type NotificationType =
  | "connect.request"
  | "connect.accepted"
  | "message"
  | "mention"
  | "group.reply"
  | "group.message"
  | "article.new"
  | "forum.new"
  | "forum.reply"
  | "comment.reply"
  | "exchange.live"
  | "concierge.reply"
  | "concierge.member_reply"
  | "event.new"
  | "problem.new"
  | "problem.resolved"
  | "exchange.new"
  | "exchange.approved"
  | "exchange.rejected"
  | "exchange.interest"
  | "exchange.accepted"
  | "exchange.declined"
  | "place.new"
  | "place.approved"
  | "place.rejected"
  | "brand.new"
  | "brand.interest"
  | "admin.message";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const pushReady = Boolean(publicKey && privateKey);
if (pushReady) webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:hello@example.com", publicKey!, privateKey!);

type Notice = {
  type: NotificationType;
  title: string;
  text: string;
  link: string;
  actorId?: string | null;
  /** What the phone shows under the title instead of `text`, e.g. the message itself. */
  preview?: string;
  /** The picture on the phone's notification, e.g. the sender's photo (lib/photo-link.ts); else the Authority logo. */
  icon?: string | null;
};

/**
 * Records an in-app notification and pushes it to every phone the member turned
 * notifications on for. Push failures never fail the action that caused them;
 * phones that have unsubscribed (404/410) are forgotten.
 */
export async function notify(userId: string, n: Notice) {
  await db.notification.create({ data: { userId, type: n.type, text: n.text, link: n.link, actorId: n.actorId ?? null } });
  await pushTo(userId, n);
}

/** Short enough for a phone's notification: one or two lines. */
export const previewOf = (text: string, max = 140) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

/**
 * Pushes a notice to the member's phones without adding to their in-app list (e.g. a second
 * message in a conversation that already has an unread notice). Messages from one person share a
 * tag, so the phone shows their latest message in place of the last one, as chat apps do.
 */
export async function pushTo(userId: string, n: Notice) {
  if (!pushReady) return;
  const subs = await db.pushSubscription.findMany({ where: { userId } });
  if (!subs.length) return;
  const chat = n.type === "message";
  const payload = JSON.stringify({
    title: n.title,
    body: n.preview || n.text,
    url: n.link,
    icon: n.icon ?? undefined,
    kind: n.type,
    tag: chat ? `message:${n.actorId}` : `${n.type}:${Date.now()}`,
    timestamp: Date.now(),
  });
  // No retries here: a chat push is sent while the sender waits.
  await deliver(subs, payload, { retries: 0 });
}

export type Device = { id: string; endpoint: string; p256dh: string; auth: string };
export type Delivery = { reached: number; failed: number; errors: string[] };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** The push service said this device is gone for good: forget it, don't retry. */
const gone = (status?: number) => status === 404 || status === 410;
/** Worth trying again: no answer, too many requests, or the push service's own trouble. */
const transient = (status?: number) => status === undefined || status === 429 || status >= 500;

/**
 * Sends one payload to many devices, `batchSize` at a time so a big send never floods the push
 * services. A device that fails for a passing reason is tried again up to `retries` times, waiting
 * longer each time. Devices that have unsubscribed (404/410) are forgotten. Never throws.
 */
export async function deliver(devices: Device[], payload: string, opts: { retries?: number; batchSize?: number; retryDelayMs?: number } = {}): Promise<Delivery> {
  const { retries = 3, batchSize = 50, retryDelayMs = 500 } = opts;
  const result: Delivery = { reached: 0, failed: 0, errors: [] };
  if (!pushReady) return { ...result, failed: devices.length, errors: devices.length ? ["Web Push keys are not set."] : [] };

  const sendOne = async (s: Device) => {
    for (let attempt = 0; ; attempt++) {
      try {
        // Urgent, so phones in battery saving still show it at once; kept a day if the phone is off.
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24, urgency: "high" });
        result.reached++;
        return;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (gone(status)) {
          await db.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
          result.failed++;
          result.errors.push(`${status}: device unsubscribed, removed`);
          return;
        }
        if (!transient(status) || attempt >= retries) {
          console.error("[push]", status ?? err);
          result.failed++;
          result.errors.push(status ? `${status}: ${(err as { body?: string }).body?.slice(0, 120) || "push service refused"}` : String((err as Error)?.message ?? err).slice(0, 120));
          return;
        }
        await wait(retryDelayMs * 2 ** attempt);
      }
    }
  };

  for (let i = 0; i < devices.length; i += batchSize) await Promise.all(devices.slice(i, i + batchSize).map(sendOne));
  return result;
}

export const pushConfigured = () => pushReady;

/**
 * Tells many members about the same thing (a new article, a forum post…), in the app and on their
 * phones. Runs after the response, a few at a time, so posting stays fast; one failure never stops
 * the rest.
 */
export function notifyMany(userIds: string[], n: Notice) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  after(async () => {
    for (let i = 0; i < ids.length; i += 8) {
      await Promise.all(ids.slice(i, i + 8).map((id) => notify(id, n).catch((err) => console.error("[notify]", n.type, err))));
    }
  });
}
