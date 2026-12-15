// Loads a full backup (Admin → Backup → "Download full backup (JSON)") into a NEW, empty database.
//
//   TARGET_DATABASE_URL="postgresql://..." npx tsx scripts/restore-backup.ts authority-backup-2026-12-16.json
//
// 1. Creates the tables on the target (prisma migrate deploy), unless they are already there.
// 2. Refuses to go on if the target already has members, so a live database is never mixed up.
// 3. Copies every row (photos included), in as many passes as foreign keys need, then moves
//    id counters past the restored rows and compares the row counts with the backup.
//
// The target is only ever TARGET_DATABASE_URL, never DATABASE_URL, so the site's current
// database can't be written by mistake. Afterwards, point DATABASE_URL (and
// DATABASE_URL_UNPOOLED) at the new database in Vercel and redeploy.

import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { Client } from "pg";

type Backup = {
  format: string;
  version: number;
  createdAt: string;
  tables: Record<
    string,
    {
      columns: { name: string; type: string }[];
      rows: Record<string, unknown>[];
    }
  >;
};

async function main() {
  const file = process.argv[2];
  const target = process.env.TARGET_DATABASE_URL;
  if (!file || !target) {
    console.error(
      'Usage: TARGET_DATABASE_URL="postgresql://..." npx tsx scripts/restore-backup.ts <backup.json>',
    );
    process.exit(2);
  }
  const backup = JSON.parse(readFileSync(file, "utf8")) as Backup;
  if (backup.format !== "authority-backup" || backup.version !== 1)
    throw new Error("This is not an AUTHORITY backup file.");
  console.log(
    `Backup from ${backup.createdAt}: ${Object.keys(backup.tables).length} tables.`,
  );

  console.log("Creating the tables on the target (prisma migrate deploy)…");
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: target,
      DATABASE_URL_UNPOOLED: target,
    },
  });

  const db = new Client({ connectionString: target });
  await db.connect();
  try {
    const members = Number(
      (await db.query(`SELECT count(*) AS n FROM "users"`)).rows[0].n,
    );
    if (members > 0)
      throw new Error(
        `The target already has ${members} user(s). Restore only into a new, empty database.`,
      );

    // The target's own column types decide how each value is sent.
    const cols = await db.query<{
      table_name: string;
      column_name: string;
      data_type: string;
    }>(
      `SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_schema = 'public'`,
    );
    const types = new Map<string, Map<string, string>>();
    for (const c of cols.rows) {
      if (!types.has(c.table_name)) types.set(c.table_name, new Map());
      types.get(c.table_name)!.set(c.column_name, c.data_type);
    }

    const value = (v: unknown, type: string | undefined) => {
      if (v && typeof v === "object" && "$base64" in v)
        return Buffer.from(
          String((v as { $base64: string }).$base64),
          "base64",
        );
      if (v !== null && (type === "json" || type === "jsonb"))
        return JSON.stringify(v);
      return v;
    };

    // Rows waiting on a row of another table (a foreign key) go round again.
    let pending = Object.entries(backup.tables).flatMap(([table, t]) => {
      const known = types.get(table);
      if (!known) {
        console.warn(`  skipped table ${table}: not in the target's schema`);
        return [];
      }
      return t.rows.map((row) => ({ table, row, known }));
    });
    for (let pass = 1; pending.length; pass++) {
      const next: typeof pending = [];
      let lastError = "";
      for (const p of pending) {
        const names = Object.keys(p.row).filter((c) => p.known.has(c));
        const sql = `INSERT INTO "${p.table}" (${names.map((c) => `"${c}"`).join(", ")}) VALUES (${names.map((_, i) => `$${i + 1}`).join(", ")})`;
        try {
          await db.query(
            sql,
            names.map((c) => value(p.row[c], p.known.get(c))),
          );
        } catch (err) {
          if ((err as { code?: string }).code !== "23503")
            throw new Error(`${p.table}: ${(err as Error).message}`);
          lastError = `${p.table}: ${(err as Error).message}`;
          next.push(p);
        }
      }
      console.log(
        `  pass ${pass}: ${pending.length - next.length} rows copied, ${next.length} waiting`,
      );
      if (next.length === pending.length)
        throw new Error(`Stuck on foreign keys (${lastError}).`);
      pending = next;
    }

    // Counters (serial / identity columns) continue after the restored rows.
    const seqs = await db.query<{ t: string; c: string; s: string }>(
      `SELECT table_name AS t, column_name AS c, pg_get_serial_sequence(format('%I', table_name), column_name) AS s
       FROM information_schema.columns WHERE table_schema = 'public' AND pg_get_serial_sequence(format('%I', table_name), column_name) IS NOT NULL`,
    );
    for (const q of seqs.rows)
      await db.query(
        `SELECT setval($1, GREATEST((SELECT max("${q.c}") FROM "${q.t}"), 1))`,
        [q.s],
      );

    let ok = true;
    for (const [table, t] of Object.entries(backup.tables)) {
      if (!types.has(table)) continue;
      const n = Number(
        (await db.query(`SELECT count(*) AS n FROM "${table}"`)).rows[0].n,
      );
      if (n !== t.rows.length) {
        ok = false;
        console.error(
          `  MISMATCH ${table}: backup ${t.rows.length}, restored ${n}`,
        );
      }
    }
    console.log(
      ok
        ? "Restored: every table has the same number of rows as the backup."
        : "Restored with mismatches (above).",
    );
    if (!ok) process.exitCode = 1;
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
