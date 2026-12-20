import { collabText } from "@/content/brand-collabs";
import { joinNotice } from "@/content/join-notice";
import { requireAdmin } from "@/lib/access";
import { EXPIRING_WINDOWS } from "@/lib/brand-collabs";
import { db } from "@/lib/db";
import { endingWithin } from "@/lib/membership";
import { activeMemberWhere } from "@/lib/social";
import { BroadcastForm, TestNoticeForm } from "./forms";

export const metadata = { title: "Notifications" };

const t = joinNotice.admin;
const b = collabText.broadcast;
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

/** Who the admin can send to: active members (by field), and the last notifications sent. */
async function loadBroadcasts() {
  const [members, fields, sent, ending] = await Promise.all([
    db.user.findMany({ where: activeMemberWhere(), select: { id: true, name: true, fieldId: true }, orderBy: { name: "asc" } }),
    db.field.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.adminBroadcast.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { sentBy: { select: { name: true } }, target: { select: { name: true } } },
    }),
    // One lookup for the widest window; the narrower counts come from it.
    endingWithin(Math.max(...EXPIRING_WINDOWS)),
  ]);
  const perField = new Map<string, number>();
  for (const m of members) if (m.fieldId) perField.set(m.fieldId, (perField.get(m.fieldId) ?? 0) + 1);
  const fieldName = new Map(fields.map((f) => [f.id, f.name]));
  const now = Date.now();
  return {
    total: members.length,
    fields: fields.map((f) => ({ id: f.id, name: f.name, count: perField.get(f.id) ?? 0 })),
    members: members.map((m) => ({ id: m.id, name: m.name?.trim() || "—" })),
    windows: EXPIRING_WINDOWS.map((days) => ({ days, count: ending.filter((e) => e.endsAt.getTime() <= Date.now() + days * 86_400_000).length })),
    sent: sent.map((s) => ({
      ...s,
      to:
        s.audience === "field"
          ? (fieldName.get(s.fieldId ?? "") ?? b.field)
          : s.audience === "member"
            ? (s.target?.name ?? b.member)
            : s.audience.startsWith("auto")
              ? b.automatic(Number(s.audience.split(":")[1]) || 3)
              : s.audience.startsWith("expiring")
                ? b.expiringShort(Number(s.audience.split(":")[1]) || 7)
                : b.allShort,
      stuck: s.status === "sending" && now - s.createdAt.getTime() > STUCK_MS,
    })),
  };
}

/** Notifications to members: the admin's own, and the "new member joined" ones with a test button. */
export default async function AdminNotifications() {
  await requireAdmin();
  const [{ batches, waiting }, cast] = await Promise.all([load(), loadBroadcasts()]);

  return (
    <>
      <h1 className="text-3xl font-medium text-brown">{t.heading}</h1>

      <section className="card mt-6">
        <h2 className="text-[1.125rem] font-medium">{b.heading}</h2>
        <div className="mt-4">
          <BroadcastForm total={cast.total} fields={cast.fields} members={cast.members} windows={cast.windows} />
        </div>
      </section>

      <h2 className="mt-10 text-[1.125rem] font-medium">{b.log}</h2>
      {cast.sent.length === 0 ? (
        <p className="card mt-3 text-center text-mute">{b.empty}</p>
      ) : (
        <div className="card mt-3 overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-mute">
              <tr>
                <th className="px-4 py-3 font-medium">{b.cols.time}</th>
                <th className="px-4 py-3 font-medium">{b.cols.message}</th>
                <th className="px-4 py-3 font-medium">{b.cols.to}</th>
                <th className="px-4 py-3 text-right font-medium">{b.cols.recipients}</th>
                <th className="px-4 py-3 text-right font-medium">{b.cols.failed}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {cast.sent.map((s) => (
                <tr key={s.id} className="align-top">
                  <td className="px-4 py-3 whitespace-nowrap">{when.format(s.createdAt)}</td>
                  <td className="max-w-md px-4 py-3">
                    <span className="block font-medium text-ink">{s.title}</span>
                    <span className="block text-mute">{s.text}</span>
                    <span className="block text-xs text-mute">
                      {s.link}
                      {s.sentBy?.name ? ` · ${s.sentBy.name}` : ""}
                      {s.status === "sending" && !s.stuck ? ` · ${b.sending}` : ""}
                    </span>
                  </td>
                  <td className="px-4 py-3">{s.to}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s.recipients}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {s.stuck ? <span className="text-error">Interrupted</span> : s.failed ? <span className="text-error">{s.failed}</span> : <span className="text-mute">0</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mt-10 text-[1.125rem] font-medium">{b.joinHeading}</h2>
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
