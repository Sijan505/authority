import "server-only";
import { db } from "@/lib/db";
import { activeMemberWhere } from "@/lib/social";

export type ProStatus = { state: "none" | "pending" | "rejected" | "expired" | "active"; note: string | null };

/** What to tell a signed-in person about their membership: pending, rejected, ended, or none yet. */
export async function proStatus(userId: string, hasPro: boolean): Promise<ProStatus> {
  if (hasPro) return { state: "active", note: null };
  const [lastPayment, everPro] = await Promise.all([
    db.payment.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } }),
    db.subscription.findFirst({ where: { userId, package: "PRO", status: "ACTIVE" } }),
  ]);
  if (lastPayment?.status === "PENDING") return { state: "pending", note: null };
  if (lastPayment?.status === "REJECTED") return { state: "rejected", note: lastPayment.note };
  if (everPro) return { state: "expired", note: null };
  return { state: "none", note: null };
}

/**
 * Active members whose membership ends within `days` days, with the day it ends. A member who has
 * already renewed (a later membership on file) is left out: their latest end date counts.
 */
export async function endingWithin(days: number, now = new Date()): Promise<{ id: string; endsAt: Date }[]> {
  const cutoff = new Date(now.getTime() + days * 86_400_000);
  const members = await db.user.findMany({
    where: activeMemberWhere(),
    select: {
      id: true,
      subscriptions: { where: { package: "PRO", status: "ACTIVE", expiresAt: { gt: now } }, orderBy: { expiresAt: "desc" }, take: 1, select: { expiresAt: true } },
    },
  });
  return members.flatMap((m) => {
    const endsAt = m.subscriptions[0]?.expiresAt;
    return endsAt && endsAt <= cutoff ? [{ id: m.id, endsAt }] : [];
  });
}
