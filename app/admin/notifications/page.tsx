import { joinNotice } from "@/content/join-notice";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { TestNoticeForm } from "./forms";

export const metadata = { title: "Notifications" };

const t = joinNotice.admin;
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kathmandu" });
/** A send still marked "sending" after this long was cut short (the server stopped mid-send). */
const STUCK_MS = 15 * 60_000;

/** The log, newest first, each send marked if it was cut short; and how many joins are waiting. */
async function load() {
  const [rows, waiting] = await Promise.all([
    db.joinNoticeBatch.findMany({
      // The row recording members from before notifications began is not a send.
      where: { OR: [{ test: true }, { memberCount: { gt: 0 } }] },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { testBy: { select: { name: true } } },
    }),
    db.memberJoinEvent.count({ where: { batchId: null } }),
  ]);
  const now = Date.now();
  return { batches: rows.map((b) => ({ ...b, stuck: b.status === "sending" && now - b.createdAt.getTime() > STUCK_MS })), waiting };
}

/** The "new member joined" notifications sent to members' phones, and a test button. */
export default async function AdminNotifications() {
  await requireAdmin();
  const { batches, waiting } = await load();

  return (
    <>
      <h1 className="text-3xl font-medium text-brown">{t.heading}</h1>
      <p className="mt-1 max-w-3xl text-mute">{t.intro}</p>

      <section className="card mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xl text-sm text-mute">{t.testHint}</p>
        <TestNoticeForm />
      </section>

      {waiting > 0 && <p className="mt-4 text-sm text-brown">{t.waiting(waiting)}</p>}

      {batches.length === 0 ? (
        <p className="card mt-6 text-center text-mute">{t.empty}</p>
      ) : (
        <div className="card mt-6 overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-mute">
              <tr>
                <th className="px-4 py-3 font-medium">{t.cols.time}</th>
                <th className="px-4 py-3 font-medium">{t.cols.kind}</th>
                <th className="px-4 py-3 text-right font-medium">{t.cols.members}</th>
                <th className="px-4 py-3 text-right font-medium">{t.cols.recipients}</th>
                <th className="px-4 py-3 text-right font-medium">{t.cols.devices}</th>
                <th className="px-4 py-3 font-medium">{t.cols.failures}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {batches.map((b) => {
                const { stuck } = b;
                return (
                  <tr key={b.id} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap">{when.format(b.sentAt ?? b.createdAt)}</td>
                    <td className="px-4 py-3">
                      <span className="text-ink">{joinNotice.title(b.memberCount || 1)}</span>
                      {b.test && <span className="ml-2 rounded-full bg-gold-pale px-2 py-0.5 text-xs text-brown">Test{b.testBy?.name ? ` · ${b.testBy.name}` : ""}</span>}
                      {b.status === "sending" && !stuck && <span className="ml-2 text-xs text-mute">sending…</span>}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{b.memberCount}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{b.recipients}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{b.devices}</td>
                    <td className="px-4 py-3">
                      {stuck ? (
                        <span className="text-error">Interrupted before it finished</span>
                      ) : b.failures || b.status === "failed" ? (
                        <span className="text-error">
                          {b.failures}
                          {b.failureNote && <span className="block text-xs text-mute">{b.failureNote}</span>}
                        </span>
                      ) : (
                        <span className="text-mute">0</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
