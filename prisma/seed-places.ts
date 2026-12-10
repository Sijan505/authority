// Seeds the places table for Kathmandu, Chitwan and Pokhara with real places from
// OpenStreetMap (free, no key): one query per city and section. Nothing is invented.
// Safe to run again; rows are upserted. This is the admin catalogue to choose picks from;
// the public lists show Authority picks only (starter picks: config/curated.ts).
//
//   npm run db:seed-places      (also runs at the end of `npm run db:seed`)
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { browseCities, placeSections } from "../config/places";
import { DB_OMIT } from "../lib/db-omit";
import { syncSection } from "../lib/places/sync";

export async function seedPlaces(db: PrismaClient<never, typeof DB_OMIT>) {
  for (const city of browseCities) {
    for (const section of placeSections) {
      try {
        const stored = await syncSection(db, section, city);
        console.log(`Places: ${section.name} ${city}: ${stored} stored from OpenStreetMap.`);
      } catch (err) {
        console.error(`Places: ${section.name} ${city} failed: ${err instanceof Error ? err.message : err}`);
      }
    }
  }
}

// Run directly (npm run db:seed-places), not when imported by prisma/seed.ts.
if (process.argv[1]?.split(/[\\/]/).slice(-2).join("/") === "prisma/seed-places.ts") {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }), omit: DB_OMIT });
  seedPlaces(db)
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
