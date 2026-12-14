import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { sinceWhere, userSince } from "@/lib/visibility";
import { db } from "@/lib/db";
import { groupUnread } from "@/lib/group";

// Members connecting and messaging. Only active (paying, verified) members take part,
// on both sides; blocks in either direction hide people from each other completely.

/** Users with an active membership right now. */
export const activeMemberWhere = (): Prisma.UserWhereInput => {
  const now = new Date();
  return {
    role: "MEMBER", // admins are never members
    status: "ACTIVE",
    onboardedAt: { not: null },
    subscriptions: { some: { package: "PRO", status: "ACTIVE", startsAt: { lte: now }, expiresAt: { gt: now } } },
  };
};

export async function isActiveMember(userId: string) {
  return (await db.user.count({ where: { id: userId, ...activeMemberWhere() } })) > 0;
}

/** True if either user has blocked the other. */
export async function blockedEitherWay(a: string, b: string) {
  return (
    (await db.userBlock.count({
      where: {
        OR: [
          { blockerId: a, blockedId: b },
          { blockerId: b, blockedId: a },
        ],
      },
    })) > 0
  );
}

/** The connection row between two users, whichever of them asked. */
export function connectionBetween(a: string, b: string) {
  return db.connection.findFirst({
    where: {
      OR: [
        { requesterId: a, addresseeId: b },
        { requesterId: b, addresseeId: a },
      ],
    },
  });
}

export type Relation = "none" | "sent" | "received" | "connected";

/** How the viewer relates to another member, from the viewer's side. */
export function relationOf(viewerId: string, c: { requesterId: string; status: string } | null): Relation {
  if (!c || c.status === "DECLINED") return "none";
  if (c.status === "ACCEPTED") return "connected";
  return c.requesterId === viewerId ? "sent" : "received";
}

export async function areConnected(a: string, b: string) {
  const c = await connectionBetween(a, b);
  return c?.status === "ACCEPTED";
}

// Admins message members without connecting; a member can reply once an admin has written to them.

/** Admin accounts that aren't suspended. */
export const adminUserWhere = (): Prisma.UserWhereInput => ({ role: "ADMIN", status: { not: "SUSPENDED" } });

/** True if adminId is an admin who has sent this member a private message (so the member may reply). */
export async function adminHasWritten(adminId: string, memberId: string) {
  const [admin, sent] = await Promise.all([
    db.user.count({ where: { id: adminId, ...adminUserWhere() } }),
    db.message.count({ where: { senderId: adminId, recipientId: memberId } }),
  ]);
  return admin > 0 && sent > 0;
}

/** Admins who have written to this member: their conversations show in the member's inbox. */
export async function adminsWhoWrote(memberId: string, since: Date | null) {
  const rows = await db.message.findMany({
    where: { recipientId: memberId, sender: adminUserWhere(), ...sinceWhere(since) },
    distinct: ["senderId"],
    select: { senderId: true },
  });
  return rows.map((r) => r.senderId);
}

/** Counts for the app's tab badges and bell. */
export async function socialCounts(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { groupReadAt: true, role: true, status: true, joinedAt: true, createdAt: true } });
  if (!user) return { messages: 0, requests: 0, notifications: 0 };
  // Nothing from before the member joined counts (lib/access.ts visibleSince).
  const since = userSince(user);
  const [direct, group, requests, notifications] = await Promise.all([
    db.message.count({ where: { recipientId: userId, readAt: null, ...sinceWhere(since) } }),
    (await isActiveMember(userId)) ? groupUnread(userId, user.groupReadAt, since) : 0,
    db.connection.count({ where: { addresseeId: userId, status: "PENDING" } }),
    db.notification.count({ where: { userId, readAt: null, ...sinceWhere(since) } }),
  ]);
  return { messages: direct + group, requests, notifications };
}

/** Ids hidden from the viewer: anyone they blocked or who blocked them. */
export async function blockedIds(userId: string) {
  const rows = await db.userBlock.findMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } });
  return rows.map((r) => (r.blockerId === userId ? r.blockedId : r.blockerId));
}
