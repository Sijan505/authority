// Clears the seeded places from Gaas, Baas and Kapas, after backing them up. Nothing is erased:
// each row gets deleted_at (a soft delete), so it can be restored.
//
//   npx tsx scripts/clear-places.ts                      # dry run: counts only, changes nothing
//   npx tsx scripts/clear-places.ts --yes                # back up, check the backup, then clear
//   npx tsx scripts/clear-places.ts --restore <file>     # undo one clearing, from its backup file
//
// The database is PLACES_DATABASE_URL if set, otherwise DATABASE_URL from .env (the local one).
// To clear production, set PLACES_DATABASE_URL to the production connection string for that one run.
//
// Order: 1. every row of the places table (and its photos' details) is written to
// backups/places-<time>.json; 2. the file is read back and its row count compared with the
// database; only if that matches, 3. cafés, bakeries and stores are cleared, then 4. every other
// place still showing (restaurants, fine dining, Authority picks, members' picks), so the lists
// start empty. Members' new places (lib/places/submissions.ts) are added after this.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

process.loadEnvFile?.(".env");

type Backup = { format: "authority-places"; createdAt: string; deletedAt: string; database: string; places: Record<string, unknown>[]; photos: Record<string, unknown>[] };

// Gaas cafés and bakeries, and every Kapas entry (the stores).
const CAFE_BAKERY_STORE = `("section" = 'GAAS' AND "category" IN ('cafe', 'bakery')) OR "section" = 'KAPAS'`;

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return "(unknown)";
  }
};

async function main() {
  const url = process.env.PLACES_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) throw new Error("No database: set PLACES_DATABASE_URL or DATABASE_URL.");
  const args = process.argv.slice(2);
  const client = new Client({ connectionString: url });
  await client.connect();
  console.log(`Database: ${hostOf(url)}`);
  try {
    if (args[0] === "--restore") await restore(client, args[1]);
    else await clear(client, args.includes("--yes"), url);
  } finally {
    await client.end();
  }
}

async function clear(client: Client, go: boolean, url: string) {
  const live = Number((await client.query(`SELECT count(*) FROM "places" WHERE "deleted_at" IS NULL`)).rows[0].count);
  const first = Number((await client.query(`SELECT count(*) FROM "places" WHERE "deleted_at" IS NULL AND (${CAFE_BAKERY_STORE})`)).rows[0].count);
  console.log(`Places showing now: ${live} (cafés, bakeries and stores: ${first}; everything else: ${live - first}).`);
  if (!go) {
    console.log("Dry run: nothing changed. Run again with --yes to back up and clear.");
    return;
  }

  // 1. Back up the whole table (photos' bytes stay in place: soft delete never touches them).
  const now = new Date();
  const places = (await client.query(`SELECT * FROM "places" ORDER BY "created_at", "id"`)).rows;
  const photos = (await client.query(`SELECT "id", "place_id", "user_id", "blob_path", "position", "width", "height", "created_at", octet_length("data") AS "bytes" FROM "place_photos" ORDER BY "id"`)).rows;
  const backup: Backup = { format: "authority-places", createdAt: now.toISOString(), deletedAt: now.toISOString(), database: hostOf(url), places, photos };
  mkdirSync("backups", { recursive: true });
  const file = path.join("backups", `places-${now.toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify(backup, null, 1));

  // 2. Check the backup before anything is cleared.
  if (!existsSync(file)) throw new Error(`Backup file missing: ${file}. Nothing was cleared.`);
  const check = JSON.parse(readFileSync(file, "utf8")) as Backup;
  const inDb = Number((await client.query(`SELECT count(*) FROM "places"`)).rows[0].count);
  if (check.format !== "authority-places" || check.places.length !== inDb || check.places.length !== places.length)
    throw new Error(`Backup check failed (${check.places.length} rows in file, ${inDb} in the database). Nothing was cleared.`);
  console.log(`Backup written and checked: ${file} (${check.places.length} places, ${check.photos.length} photos).`);

  // 3 and 4. Soft delete, in one transaction, all stamped with the backup's time.
  await client.query("BEGIN");
  try {
    const a = await client.query(`UPDATE "places" SET "deleted_at" = $1 WHERE "deleted_at" IS NULL AND (${CAFE_BAKERY_STORE})`, [now]);
    const b = await client.query(`UPDATE "places" SET "deleted_at" = $1 WHERE "deleted_at" IS NULL`, [now]);
    await client.query("COMMIT");
    console.log(`Cleared ${a.rowCount} cafés, bakeries and stores, then ${b.rowCount} other places. The lists are empty.`);
    console.log(`To undo: npx tsx scripts/clear-places.ts --restore ${file}`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }
}

async function restore(client: Client, file: string | undefined) {
  if (!file || !existsSync(file)) throw new Error("Usage: npx tsx scripts/clear-places.ts --restore backups/places-<time>.json");
  const backup = JSON.parse(readFileSync(file, "utf8")) as Backup;
  if (backup.format !== "authority-places") throw new Error("Not a places backup.");
  const ids = backup.places.filter((p) => p.deleted_at === null).map((p) => String(p.id));
  // Only rows this clearing removed: same time stamp, and showing before it.
  const r = await client.query(`UPDATE "places" SET "deleted_at" = NULL WHERE "id" = ANY($1) AND "deleted_at" = $2`, [ids, new Date(backup.deletedAt)]);
  console.log(`Restored ${r.rowCount} places from ${file}.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
