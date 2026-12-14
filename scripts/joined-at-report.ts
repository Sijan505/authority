// Lists members whose joined_at had to be estimated from their account creation date, because
// no membership activation was on record when joined_at was introduced (migration
// 20261214150000_member_joined_at).
//
//   npx tsx --env-file=.env scripts/joined-at-report.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
async function main() {
  const now = new Date();
  const rows = await db.user.findMany({
    where: { joinedAtEstimated: true },
    orderBy: { createdAt: "asc" },
    select: {
      username: true,
      name: true,
      joinedAt: true,
      subscriptions: {
        where: { package: "PRO", status: "ACTIVE", expiresAt: { gt: now } },
        select: { id: true },
      },
    },
  });
  const all = await db.user.count({ where: { role: "MEMBER" } });
  const fmt = (d: Date | null) =>
    d
      ? d.toLocaleString("en-GB", {
          timeZone: "Asia/Kathmandu",
          dateStyle: "medium",
          timeStyle: "short",
        })
      : "-";
  console.log(
    `${rows.length} of ${all} member accounts have an estimated joined_at (times in Asia/Kathmandu):`,
  );
  for (const r of rows)
    console.log(
      `- ${r.name ?? "(no name)"} [${r.username ?? "no username"}] joined_at=${fmt(r.joinedAt)} ${r.subscriptions.length ? "ACTIVE MEMBER" : "not an active member"}`,
    );
  await db.$disconnect();
}

main();
