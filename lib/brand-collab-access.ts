import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

type Viewer = { isAdmin: boolean; plan: string | null; user: { id: string } };

/**
 * Which collabs someone sees. Admins: all, drafts included. Members: collabs that are not drafts
 * and either shown to all members or list them (an admin checks a collab with a few members first).
 */
export function visibleCollabWhere(viewer: Viewer): Prisma.BrandCollabWhereInput {
  if (viewer.isAdmin) return {};
  return { status: { not: "draft" }, OR: [{ audience: "all" }, { viewers: { some: { userId: viewer.user.id } } }] };
}

/** True if Brand collabs should show up for this person at all (home, Account menu, Exchange). */
export async function seesBrandCollabs(viewer: Viewer) {
  if (viewer.isAdmin) return true;
  if (viewer.plan !== "PRO") return false;
  return (await db.brandCollab.count({ where: visibleCollabWhere(viewer), take: 1 })) > 0;
}

/** True if this person may open this collab. */
export async function canSeeCollab(viewer: Viewer, collabId: string) {
  if (viewer.isAdmin) return true;
  return (await db.brandCollab.count({ where: { id: collabId, ...visibleCollabWhere(viewer) } })) > 0;
}
