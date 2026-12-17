import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { copy } from "@/content/copy";
import { db } from "@/lib/db";
import { recordJoin, sendJoinNoticesSoon } from "@/lib/join-notice";

type Tx = Prisma.TransactionClient | typeof db;

/**
 * Posts "[Name] joined Authority as a [Field] member" in the members' group chat
 * when someone becomes a member for the first time. Renewals, and members coming
 * back after a lapse, post nothing. Call it inside the transaction that activates
 * the subscription, passing that subscription's id.
 */
export async function postGroupJoin(tx: Tx, userId: string, subscriptionId: string, at: Date) {
  const earlier = await tx.subscription.count({
    where: { userId, package: "PRO", id: { not: subscriptionId }, startsAt: { not: null } },
  });
  if (earlier > 0) return;

  const user = await tx.user.findUnique({ where: { id: userId }, select: { name: true, field: { select: { name: true } } } });
  if (!user) return;
  const body = copy.group.joined(user.name?.trim() || "A new member", user.field?.name ?? null);
  // joinKey is unique, so a person is only ever announced once.
  await tx.groupMessage.upsert({
    where: { joinKey: userId },
    // Dated at the activation moment, the same as the member's joinedAt, so the new member sees it too.
    create: { userId, kind: "join", body, joinKey: userId, createdAt: at },
    update: {},
  });
}

/**
 * Starts a member's visible history: called (inside the activating transaction) when a membership
 * begins and they had none running, so a new member and one coming back after a lapse both get a
 * fresh joinedAt. Renewals don't call it. Nothing else writes joinedAt.
 */
export async function markJoined(tx: Tx, userId: string, at: Date) {
  await tx.user.update({ where: { id: userId }, data: { joinedAt: at, joinedAtEstimated: false } });
  // "A new member joined" for everyone else: queued here, once per person ever, and sent after the
  // response (lib/join-notice.ts), so a push problem can never fail the activation.
  await recordJoin(tx, userId, at);
  sendJoinNoticesSoon();
}

/** Group messages posted by others since the member last opened the group, and not before they joined. */
export async function groupUnread(userId: string, readAt: Date | null, since: Date | null) {
  return db.groupMessage.count({
    where: {
      userId: { not: userId },
      removedAt: null,
      createdAt: { ...(readAt ? { gt: readAt } : {}), ...(since ? { gte: since } : {}) },
    },
  });
}
