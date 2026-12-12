// One-time cleanup asked for on 12 December 2026: delete every account except admins, so that from
// now on only members given a username and code (Admin → Members) can sign in. Their profiles,
// messages, connections and membership records go with them (the database cascades); articles
// and places they added stay, without an author.
//
// Runs in "vercel-build" (package.json), but only acts on production builds of the authority6
// project (www.authoritynepal.com), never on the old project that builds from the same repository.
// It only touches accounts created before CUTOFF, so later builds delete nothing new.
// Remove this script (and its line in package.json) once it has run.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const PROJECT_ID = "prj_NVL7Ocic3LaZpeh6UaTCqNY2FP1K";
const CUTOFF = new Date("2026-12-12T12:15:00Z");

async function main() {
  if (process.env.VERCEL_PROJECT_ID !== PROJECT_ID || process.env.VERCEL_ENV !== "production") {
    console.log("[once-remove-members] not the authority6 production build; nothing to do.");
    return;
  }
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL }),
  });
  try {
    const admins = await db.user.count({ where: { role: "ADMIN" } });
    const where = { role: { not: "ADMIN" as const }, createdAt: { lt: CUTOFF } };
    const toDelete = await db.user.count({ where });
    const { count } = await db.user.deleteMany({ where });
    console.log(`[once-remove-members] kept ${admins} admin account(s); deleted ${count} of ${toDelete} other account(s).`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error("[once-remove-members] failed:", err);
  process.exit(1);
});
