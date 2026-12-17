import "server-only";
import { after } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { joinNotice as t } from "@/content/join-notice";
import { db } from "@/lib/db";
import { deliver, pushConfigured, type Delivery } from "@/lib/notify";

/**
 * "A new member joined AUTHORITY" on every member's and admin's phone.
 *
 * 1. Recording. When a membership is activated, lib/group.ts markJoined (on the server, inside the
 *    activating transaction) calls recordJoin. It writes one MemberJoinEvent per person, ever: the
 *    user id is unique, so re-saving or re-activating a member never queues them again.
 * 2. Queue. Nothing is sent in the request that activates the member, so a push problem can never
 *    fail an activation. processJoinNotices runs afterwards (after()), and again whenever the app
 *    polls its badges or the daily cron runs, so nothing waits in the queue for long.
 * 3. Grouping. The first join after a quiet spell is sent at once. Joins within `groupMinutes` of
 *    the last notification wait, and go out together when that window ends: "3 new members joined".
 * 4. Who gets it: admins and current members, with "Notify me when new members join" on, on every
 *    device they turned notifications on for. Never the new members themselves, never anyone who
 *    joined after them (they don't see older news), never signed-in people who aren't members.
 */

type Tx = Prisma.TransactionClient | typeof db;

const MINUTE = 60_000;

/** Queues "a new member joined" for this person, unless they were ever queued before. */
export async function recordJoin(tx: Tx, userId: string, at: Date) {
  await tx.memberJoinEvent.upsert({ where: { userId }, create: { userId, joinedAt: at }, update: {} });
}

/** The phone notification, as the service worker (public/sw.js) reads it. */
export function joinPayload(count: number, test = false) {
  return JSON.stringify({
    title: t.title(count),
    body: test ? t.testBody : t.body(count),
    url: t.link,
    kind: "members.joined",
    tag: t.tag,
    timestamp: Date.now(),
  });
}

/** Admins, and members whose membership is running now and who joined no later than `cutoff`. */
async function recipients(exclude: string[], cutoff: Date, now: Date) {
  const users = await db.user.findMany({
    where: {
      status: "ACTIVE",
      notifyNewMembers: true,
      id: { notIn: exclude },
      pushSubscriptions: { some: {} },
      OR: [
        { role: "ADMIN" },
        {
          role: "MEMBER",
          onboardedAt: { not: null },
          fieldId: { not: null },
          // Joined after the news: they don't see it (lib/visibility.ts), so they aren't told.
          OR: [{ joinedAt: { lte: cutoff } }, { joinedAt: null, createdAt: { lte: cutoff } }],
          subscriptions: { some: { package: "PRO", status: "ACTIVE", startsAt: { lte: now }, expiresAt: { gt: now } } },
        },
      ],
    },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

/** A short note of what failed, for the admin log. */
const noteOf = (d: Delivery) => (d.errors.length ? [...new Set(d.errors)].slice(0, 3).join(" · ").slice(0, 500) : null);

/**
 * Sends what's due in the queue: claims every waiting join into one batch (unless the last
 * notification went out less than `groupMinutes` ago), then pushes it. Safe to call any time and
 * from many places at once: the lock and the claim make sure each join is sent once.
 */
export async function processJoinNotices(opts: { now?: Date; retryDelayMs?: number } = {}) {
  const now = opts.now ?? new Date();
  // The cheap check first: almost always there's nothing waiting.
  if (!(await db.memberJoinEvent.count({ where: { batchId: null, joinedAt: { lte: now } } }))) return null;

  const claim = await db.$transaction(async (tx) => {
    // One sender at a time, across every server instance (held until this transaction ends).
    const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(727001) AS locked`;
    if (!locked) return null;
    const waiting = await tx.memberJoinEvent.findMany({ where: { batchId: null, joinedAt: { lte: now } }, orderBy: { joinedAt: "asc" }, select: { id: true, userId: true, joinedAt: true } });
    if (!waiting.length) return null;
    const last = await tx.joinNoticeBatch.findFirst({ where: { test: false, memberCount: { gt: 0 } }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
    if (last && now.getTime() - last.createdAt.getTime() < t.groupMinutes * MINUTE) return null; // grouped: sent when the window ends
    const batch = await tx.joinNoticeBatch.create({ data: { memberCount: waiting.length, createdAt: now } });
    await tx.memberJoinEvent.updateMany({ where: { id: { in: waiting.map((w) => w.id) }, batchId: null }, data: { batchId: batch.id } });
    return { batchId: batch.id, waiting };
  });
  if (!claim) return null;

  const { batchId, waiting } = claim;
  try {
    const newIds = waiting.map((w) => w.userId);
    const cutoff = waiting[waiting.length - 1].joinedAt;
    const people = await recipients(newIds, cutoff, now);
    const devices = people.length ? await db.pushSubscription.findMany({ where: { userId: { in: people } }, select: { id: true, endpoint: true, p256dh: true, auth: true } }) : [];
    const d = await deliver(devices, joinPayload(waiting.length), { retries: t.retries, batchSize: t.sendBatchSize, retryDelayMs: opts.retryDelayMs });
    return await db.joinNoticeBatch.update({
      where: { id: batchId },
      data: { status: devices.length && !d.reached ? "failed" : "sent", recipients: people.length, devices: d.reached, failures: d.failed, failureNote: noteOf(d), sentAt: new Date() },
    });
  } catch (err) {
    console.error("[join-notice]", err);
    return db.joinNoticeBatch.update({ where: { id: batchId }, data: { status: "failed", failureNote: String((err as Error)?.message ?? err).slice(0, 500), sentAt: new Date() } }).catch(() => null);
  }
}

const run = (opts?: Parameters<typeof processJoinNotices>[0]) => processJoinNotices(opts).catch((err) => console.error("[join-notice]", err));

/**
 * After an activation: sends once the response has gone. Waits a few seconds first so that several
 * members activated together (a run of payments verified one after another) go out as one message.
 */
export function sendJoinNoticesSoon() {
  after(async () => {
    await new Promise((r) => setTimeout(r, 15_000));
    await run();
  });
}

let lastCheck = 0;
/**
 * From the app's regular badge poll: sends anything whose grouping window has ended. At most once a
 * minute per server, after the response, so the poll itself never slows down.
 */
export function checkJoinNotices() {
  const now = Date.now();
  if (now - lastCheck < MINUTE) return;
  lastCheck = now;
  after(() => run());
}

/** Admin → Notifications → "Send test notification": to the admin's own devices only, logged. */
export async function sendTestJoinNotice(adminId: string) {
  if (!pushConfigured()) return { status: "not-configured" as const };
  const devices = await db.pushSubscription.findMany({ where: { userId: adminId }, select: { id: true, endpoint: true, p256dh: true, auth: true } });
  if (!devices.length) return { status: "no-devices" as const };
  const batch = await db.joinNoticeBatch.create({ data: { test: true, testById: adminId, memberCount: 1, recipients: 1 } });
  const d = await deliver(devices, joinPayload(1, true), { retries: t.retries });
  await db.joinNoticeBatch.update({
    where: { id: batch.id },
    data: { status: d.reached ? "sent" : "failed", devices: d.reached, failures: d.failed, failureNote: noteOf(d), sentAt: new Date() },
  });
  return { status: "sent" as const, ...d };
}
