// Seeds the places table for Kathmandu, Chitwan and Pokhara with real Google places: for each
// city and section it runs one Nearby Search and stores the top places' IDs, Authority
// category and lat/lng (the only Google data the terms allow storing). Nothing is invented:
// without GOOGLE_PLACES_API_KEY it does nothing. Safe to run again; rows are upserted.
//
//   npm run db:seed-places      (also runs at the end of `npm run db:seed`)
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { browseCities, placeSections } from "../config/places";
import { searchNearby } from "../lib/places/google-api";
import { categoryOf, nearbyRequest } from "../lib/places/logic";

const PER_SECTION = 10;

export async function seedPlaces(db: PrismaClient) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) {
    console.log("Places: GOOGLE_PLACES_API_KEY is not set, skipping (no sample places are invented).");
    return;
  }
  for (const city of browseCities) {
    for (const section of placeSections) {
      try {
        const places = (await searchNearby(key, nearbyRequest(section, city, null))).filter((p) => p.businessStatus !== "CLOSED_PERMANENTLY").slice(0, PER_SECTION);
        for (const p of places) {
          const location = p.location ? { lat: p.location.lat, lng: p.location.lng, cachedAt: new Date() } : {};
          const category = categoryOf(section, p)?.key ?? null;
          await db.place.upsert({
            where: { googlePlaceId_section_city: { googlePlaceId: p.id, section: section.db, city } },
            create: { googlePlaceId: p.id, section: section.db, city, category, ...location },
            update: { category, ...location },
          });
        }
        console.log(`Places: ${section.name} ${city}: ${places.length} stored.`);
      } catch (err) {
        console.error(`Places: ${section.name} ${city} failed: ${err instanceof Error ? err.message : err}`);
      }
    }
  }
}

// Run directly (npm run db:seed-places), not when imported by prisma/seed.ts.
if (process.argv[1]?.split(/[\\/]/).slice(-2).join("/") === "prisma/seed-places.ts") {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  seedPlaces(db)
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
