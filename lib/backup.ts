import "server-only";
import { Client } from "pg";
import { PdfWriter } from "@/lib/pdf";

/**
 * Whole-database backups for admins (Admin → Backup), streamed so any size fits:
 *
 *  - JSON: every table, every row, every column exactly (photos as base64). This is the one to
 *    keep: scripts/restore-backup.ts loads it into a new, empty database.
 *  - PDF: the same records to read or print. Photos are listed by size, not drawn, and secrets
 *    (code and password hashes, session and push keys) are hidden.
 *
 * Reads with plain SQL over its own connection, so new tables are included without changes here.
 */

const BATCH = 300;
/** Columns never printed in the PDF (they stay in the JSON, which a restore needs). */
const SECRET =
  /(hash|token|secret|password|p256dh|^auth$|^code$|access_code|endpoint|signature)/i;
/** Prisma's own bookkeeping; `prisma migrate deploy` recreates it on a new database. */
const SKIP = new Set(["_prisma_migrations"]);

type Table = {
  name: string;
  columns: { name: string; type: string }[];
  rows: number;
};

async function connect() {
  const url = (
    process.env.DATABASE_URL_UNPOOLED ??
    process.env.DATABASE_URL ??
    ""
  ).replace(/sslmode=(prefer|require|verify-ca)\b/, "sslmode=verify-full");
  const client = new Client({ connectionString: url });
  await client.connect();
  // A backup only ever reads, and sees one consistent snapshot of the whole database.
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  return client;
}

async function tables(client: Client): Promise<Table[]> {
  const { rows } = await client.query<{
    table_name: string;
    column_name: string;
    data_type: string;
  }>(
    `SELECT c.table_name, c.column_name, c.data_type FROM information_schema.columns c
     JOIN information_schema.tables t ON t.table_name = c.table_name AND t.table_schema = c.table_schema
     WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
     ORDER BY c.table_name, c.ordinal_position`,
  );
  const byName = new Map<string, Table>();
  for (const r of rows) {
    if (SKIP.has(r.table_name)) continue;
    const t = byName.get(r.table_name) ?? {
      name: r.table_name,
      columns: [],
      rows: 0,
    };
    t.columns.push({ name: r.column_name, type: r.data_type });
    byName.set(r.table_name, t);
  }
  const list = [...byName.values()];
  for (const t of list)
    t.rows = Number(
      (
        await client.query<{ n: string }>(
          `SELECT count(*) AS n FROM "${t.name}"`,
        )
      ).rows[0].n,
    );
  return list;
}

async function* rowsOf(client: Client, t: Table) {
  // Ordered by the primary key (or the first column) so pages never overlap or skip.
  const pk = await client.query<{ attname: string }>(
    `SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
     WHERE i.indrelid = $1::regclass AND i.indisprimary`,
    [`"${t.name}"`],
  );
  const order = (
    pk.rows.length ? pk.rows.map((r) => r.attname) : [t.columns[0].name]
  )
    .map((c) => `"${c}"`)
    .join(", ");
  for (let offset = 0; ; offset += BATCH) {
    const { rows } = await client.query(
      `SELECT * FROM "${t.name}" ORDER BY ${order} LIMIT ${BATCH} OFFSET ${offset}`,
    );
    for (const r of rows) yield r as Record<string, unknown>;
    if (rows.length < BATCH) return;
  }
}

const enc = new TextEncoder();

function jsonValue(v: unknown): unknown {
  if (Buffer.isBuffer(v)) return { $base64: v.toString("base64") };
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "bigint") return v.toString();
  return v;
}

/** The JSON backup as a stream. */
export function jsonBackupStream(meta: { site: string; by: string }) {
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const client = await connect();
      try {
        const list = await tables(client);
        const w = (s: string) => controller.enqueue(enc.encode(s));
        w(
          `{"format":"authority-backup","version":1,"createdAt":${JSON.stringify(new Date().toISOString())},"site":${JSON.stringify(meta.site)},"by":${JSON.stringify(meta.by)},"tables":{`,
        );
        for (const [i, t] of list.entries()) {
          w(
            `${i ? "," : ""}\n${JSON.stringify(t.name)}:{"columns":${JSON.stringify(t.columns)},"rows":[`,
          );
          let first = true;
          for await (const row of rowsOf(client, t)) {
            const out: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(row)) out[k] = jsonValue(v);
            w(`${first ? "" : ","}\n${JSON.stringify(out)}`);
            first = false;
          }
          w("]}");
        }
        w("\n}}\n");
        controller.close();
      } catch (err) {
        controller.error(err);
      } finally {
        await client.query("ROLLBACK").catch(() => {});
        await client.end().catch(() => {});
      }
    },
  });
}

const KTM = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kathmandu",
});

function pdfValue(column: string, v: unknown): string {
  if (v === null || v === undefined) return "-";
  if (SECRET.test(column)) return "[hidden]";
  if (Buffer.isBuffer(v))
    return `[file or photo, ${Math.max(1, Math.round(v.length / 1024))} KB - kept in the JSON backup]`;
  if (v instanceof Date) return `${KTM.format(v)} (Nepal time)`;
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** The PDF backup as a stream. */
export function pdfBackupStream(meta: { site: string; by: string }) {
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const client = await connect();
      try {
        const list = await tables(client);
        const made = `${KTM.format(new Date())} (Nepal time)`;
        const pdf = new PdfWriter(
          (c) => controller.enqueue(c),
          `AUTHORITY database backup, ${made}`,
        );
        pdf.text("AUTHORITY - DATABASE BACKUP", true);
        pdf.text(`Made ${made} by ${meta.by}, from ${meta.site}.`);
        pdf.text("");
        pdf.text(
          "Every table and every record, to read or print. Photos are listed by size, and secret values (code and password hashes, session and notification keys) are hidden. To restore the database, use the JSON backup downloaded alongside this file.",
        );
        pdf.text("");
        pdf.text("Tables", true);
        for (const t of list)
          pdf.text(
            `  ${t.name.padEnd(36, ".")} ${t.rows} record${t.rows === 1 ? "" : "s"}`,
          );
        // Empty tables are only in the list above; the rest follow one another, each heading kept
        // with its first record.
        for (const t of list.filter((t) => t.rows > 0)) {
          pdf.keep(Math.min(t.columns.length + 6, 20));
          pdf.text("");
          pdf.text(
            `${t.name}  (${t.rows} record${t.rows === 1 ? "" : "s"})`.toUpperCase(),
            true,
          );
          pdf.text("-".repeat(60));
          let n = 0;
          const width = Math.min(
            24,
            Math.max(...t.columns.map((c) => c.name.length)),
          );
          for await (const row of rowsOf(client, t)) {
            n += 1;
            pdf.keep(Math.min(t.columns.length + 2, 12));
            pdf.text(`#${n}`, true);
            for (const c of t.columns)
              pdf.text(
                `  ${c.name.padEnd(width)}  ${pdfValue(c.name, row[c.name])}`,
              );
            pdf.text("");
          }
        }
        pdf.end();
        controller.close();
      } catch (err) {
        controller.error(err);
      } finally {
        await client.query("ROLLBACK").catch(() => {});
        await client.end().catch(() => {});
      }
    },
  });
}
