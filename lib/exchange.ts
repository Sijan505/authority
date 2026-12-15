import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { hiddenUserIds, visibleSince, type Viewer } from "@/lib/access";
import { db } from "@/lib/db";
import { sinceWhere } from "@/lib/visibility";

export * from "@/lib/exchange-rules";

/** A member of The Exchange: an active, onboarded member with a field, or an admin. */
export function inExchange(viewer: Viewer | null): boolean {
  return !!viewer && !viewer.suspended && viewer.plan === "PRO" && viewer.onboarded && (viewer.staff || !!viewer.user.fieldId);
}

/** Approved and not expired. */
export const liveWhere = (now = new Date()): Prisma.ExchangePostWhereInput => ({ status: "APPROVED", expiresAt: { gt: now } });

/**
 * The posts a member may read: live, in their field (admins: any field, or the one picked),
 * posted after the member joined, and never from someone blocked either way.
 */
export async function visiblePostsWhere(viewer: Viewer, fieldId?: string): Promise<Prisma.ExchangePostWhereInput> {
  const hidden = await hiddenUserIds(viewer.user.id);
  return {
    ...liveWhere(),
    ...(viewer.staff ? (fieldId ? { fieldId } : {}) : { fieldId: viewer.user.fieldId! }),
    ...sinceWhere(visibleSince(viewer)),
    userId: { notIn: hidden },
  };
}

/** One post, if this member may read it; their own posts always (any status). */
export async function findVisiblePost(viewer: Viewer, postId: string) {
  const post = await db.exchangePost.findUnique({ where: { id: postId } });
  if (!post) return null;
  if (post.userId === viewer.user.id || viewer.isAdmin) return post;
  const where = await visiblePostsWhere(viewer);
  return (await db.exchangePost.count({ where: { ...where, id: postId } })) ? post : null;
}
