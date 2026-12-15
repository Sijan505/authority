import "server-only";
import { db } from "@/lib/db";
import { sendTeamEmail } from "@/lib/mail";
import { notify } from "@/lib/notify";
import { siteUrl } from "@/lib/site-url";

/**
 * How much of the database's storage allowance is used, and the alert that goes to the admin
 * Problems page before it runs out.
 *
 * The allowance is Neon's Free plan: 1 GB per project. When it is full nothing is deleted,
 * but saving anything new fails, so admins are told at 70%, 85% and 95%. Set
 * DB_STORAGE_LIMIT_MB to change the allowance (for example after moving to a bigger database).
 */
export const STORAGE_LEVELS = [70, 85, 95] as const;

export function storageLimitBytes() {
  const mb = Number(process.env.DB_STORAGE_LIMIT_MB);
  return (Number.isFinite(mb) && mb > 0 ? mb : 1024) * 1024 * 1024;
}

export type DbUsage = {
  usedBytes: number;
  limitBytes: number;
  percent: number;
  tables: { name: string; bytes: number; rows: number }[];
};

/** The database's size and its biggest tables (Postgres's own measure, data plus indexes). */
export async function dbUsage(): Promise<DbUsage> {
  const [size, tables] = await Promise.all([
    db.$queryRaw<
      { bytes: bigint }[]
    >`SELECT pg_database_size(current_database()) AS bytes`,
    db.$queryRaw<{ name: string; bytes: bigint; rows: bigint }[]>`
      SELECT c.relname AS name, pg_total_relation_size(c.oid) AS bytes, GREATEST(c.reltuples, 0)::bigint AS rows
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r'
      ORDER BY pg_total_relation_size(c.oid) DESC`,
  ]);
  const usedBytes = Number(size[0]?.bytes ?? 0);
  const limitBytes = storageLimitBytes();
  return {
    usedBytes,
    limitBytes,
    percent: Math.round((usedBytes / limitBytes) * 1000) / 10,
    tables: tables.map((t) => ({
      name: t.name,
      bytes: Number(t.bytes),
      rows: Number(t.rows),
    })),
  };
}

export const formatBytes = (b: number) =>
  b >= 1024 ** 3
    ? `${(b / 1024 ** 3).toFixed(2)} GB`
    : b >= 1024 ** 2
      ? `${(b / 1024 ** 2).toFixed(1)} MB`
      : `${Math.max(1, Math.round(b / 1024))} KB`;

const MARK = (level: number) => `[storage ${level}%]`;

/**
 * Raises a storage alert on the admin Problems page (and tells admins in the app and by email)
 * when usage crosses a level. Safe to run any number of times: a level alerts again only if it
 * has had no alert (open or resolved, at that level or higher) for two weeks.
 */
export async function checkDbStorage() {
  const usage = await dbUsage();
  const level = [...STORAGE_LEVELS].reverse().find((l) => usage.percent >= l);
  if (!level) return { usage, raised: null };

  // One alert per level every two weeks; a higher level's alert also covers the lower ones.
  const recent = await db.problemReport.findMany({
    where: {
      category: "storage",
      userId: null,
      createdAt: { gte: new Date(Date.now() - 14 * 86_400_000) },
    },
    select: { message: true },
  });
  if (
    recent.some((r) =>
      STORAGE_LEVELS.some((l) => l >= level && r.message.startsWith(MARK(l))),
    )
  )
    return { usage, raised: null };

  const used = formatBytes(usage.usedBytes);
  const limit = formatBytes(usage.limitBytes);
  const biggest = usage.tables
    .slice(0, 5)
    .map((t) => `• ${t.name}: ${formatBytes(t.bytes)}`)
    .join("\n");
  const message =
    `${MARK(level)} The database is ${usage.percent}% full (${used} of ${limit}).\n\n` +
    `When it is full, nothing is lost, but members can no longer save anything new (messages, photos, sign-ups).\n\n` +
    `What to do: download a backup now (Admin → Backup), then set up a bigger or a new database and send its connection details to whoever maintains the site.\n\n` +
    `Biggest tables:\n${biggest}`;
  const report = await db.problemReport.create({
    data: {
      userId: null,
      category: "storage",
      message,
      page: "/admin/backup",
      device: "Checked by the site",
    },
  });

  // Tell every admin in the app (and on their phone) and the Authority inbox. A failure here never
  // undoes the alert, which is already on the Problems page.
  const admins = await db.user.findMany({
    where: { role: "ADMIN", status: "ACTIVE" },
    select: { id: true },
  });
  for (const a of admins) {
    await notify(a.id, {
      type: "problem.new",
      title: `Database ${usage.percent}% full`,
      text: `${used} of ${limit} used. Download a backup.`,
      link: "/admin/problems",
    }).catch((err) => console.error("[db-usage] notify", err));
  }
  await sendTeamEmail(
    `Authority database ${usage.percent}% full`,
    `${message}\n\nSee it: ${siteUrl()}/admin/problems\nBackup: ${siteUrl()}/admin/backup`,
  );
  return { usage, raised: report.id };
}
