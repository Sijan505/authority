import { requireAdmin } from "@/lib/access";
import { STORAGE_LEVELS, dbUsage, formatBytes } from "@/lib/db-usage";

export const metadata = { title: "Backup" };

/** Admin → Backup: how full the database is, and the two backup downloads. */
export default async function AdminBackup() {
  await requireAdmin();
  const usage = await dbUsage();
  const pct = Math.min(100, usage.percent);
  const tone =
    usage.percent >= STORAGE_LEVELS[1]
      ? "bg-error"
      : usage.percent >= STORAGE_LEVELS[0]
        ? "bg-tika"
        : "bg-brown";

  return (
    <>
      <h1 className="text-3xl font-medium text-brown">Backup</h1>
      <p className="mt-1 max-w-2xl text-mute">
        Download a copy of everything in the database, and see how much of its
        free space is used. The site checks every day and posts an alert on the
        Problems page at {STORAGE_LEVELS.join("%, ")}% full.
      </p>

      <section className="card mt-6" aria-labelledby="space-h">
        <h2 id="space-h" className="font-medium text-ink">
          Database space
        </h2>
        <p className="mt-2 text-2xl text-brown">
          {usage.percent}%{" "}
          <span className="text-base text-mute">
            full: {formatBytes(usage.usedBytes)} of{" "}
            {formatBytes(usage.limitBytes)}
          </span>
        </p>
        <div
          className="mt-3 h-3 overflow-hidden rounded-full bg-line"
          role="meter"
          aria-label="Database space used"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <div
            className={`h-full rounded-full ${tone}`}
            style={{ width: `${Math.max(pct, 1)}%` }}
          />
        </div>
        <p className="mt-3 text-sm text-mute">
          When it is full nothing is lost, but members can no longer save
          anything new. Before that, download a backup and move to a bigger or a
          new database.
        </p>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-tika">
            What takes the space
          </summary>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-mute">
                <th className="py-1 font-normal">Table</th>
                <th className="py-1 text-right font-normal">Records (about)</th>
                <th className="py-1 text-right font-normal">Size</th>
              </tr>
            </thead>
            <tbody>
              {usage.tables.slice(0, 12).map((t) => (
                <tr key={t.name} className="border-t border-line">
                  <td className="py-1.5 font-mono">{t.name}</td>
                  <td className="py-1.5 text-right tabular-nums">
                    {t.rows.toLocaleString("en-GB")}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {formatBytes(t.bytes)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className="card mt-6" aria-labelledby="dl-h">
        <h2 id="dl-h" className="font-medium text-ink">
          Download a backup
        </h2>
        <p className="mt-2 text-sm text-mute">
          Download both and keep them somewhere safe (your computer and a cloud
          drive). They hold members&apos; personal details.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href="/admin/backup/pdf" className="btn" download>
            Download PDF (to read or print)
          </a>
          <a href="/admin/backup/json" className="btn btn-alt" download>
            Download full backup (JSON, to restore)
          </a>
        </div>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-mute">
          <li>
            <strong className="text-ink">PDF</strong>: every table and record,
            readable. Photos are listed by size, and secret values (sign-in
            codes, password hashes) are hidden. A PDF cannot be loaded back into
            a database.
          </li>
          <li>
            <strong className="text-ink">Full backup (JSON)</strong>: everything
            exactly, photos included. This is the file that moves the site to a
            new database.
          </li>
        </ul>
        <p className="mt-3 text-sm text-mute">
          A large database can take a minute or two to download. Each download
          is recorded in the admin activity log.
        </p>
      </section>
    </>
  );
}
