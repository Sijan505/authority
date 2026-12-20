import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { BulkEndForm } from "./form";

export const metadata = { title: "End memberships" };

/** Admin: end every current membership on one date, keeping the members ticked (paid members are ticked to start with). */
export default async function BulkEndPage() {
  await requireAdmin();
  const now = new Date();
  const members = await db.user.findMany({
    where: { role: "MEMBER", subscriptions: { some: { package: "PRO", status: "ACTIVE", startsAt: { lte: now }, expiresAt: { gt: now } } } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      username: true,
      subscriptions: { where: { package: "PRO", status: "ACTIVE", expiresAt: { gt: now } }, orderBy: { expiresAt: "desc" }, take: 1, select: { expiresAt: true } },
      _count: { select: { payments: { where: { status: "VERIFIED" } } } },
    },
  });
  const rows = members.map((m) => ({
    id: m.id,
    name: m.name ?? m.username ?? "Member",
    username: m.username ?? "",
    until: formatDate(m.subscriptions[0]?.expiresAt ?? null),
    paid: m._count.payments > 0,
  }));
  // Five days from today, in Nepal.
  const defaultUntil = new Date(now.getTime() + (5 * 24 * 60 + 5 * 60 + 45) * 60 * 1000).toISOString().slice(0, 10);

  return (
    <div className="max-w-2xl">
      <p className="pay-eyebrow">
        <Link href="/admin/members">Members</Link>
      </p>
      <h1 className="mt-1">End memberships on a date</h1>
      <p className="mt-1 text-mute">
        Every member below whose membership runs past the date will end on it. Tick anyone who keeps theirs; members with a verified payment are ticked to start with. Memberships that
        already end sooner are not lengthened. Each change is recorded in the audit log, and a member&apos;s end date can still be changed on their own page.
      </p>
      <div className="mt-6">{rows.length ? <BulkEndForm rows={rows} defaultUntil={defaultUntil} /> : <p className="text-mute">No one has a membership right now.</p>}</div>
    </div>
  );
}
