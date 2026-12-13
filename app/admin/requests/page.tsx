import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { copy } from "@/content/copy";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { DeleteRequestButton, EditRequestForm, LockButton, MessageItem, ReplyForm } from "./ReplyForm";

export const metadata = { title: "Request Desk" };

const when = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kathmandu" });

/**
 * The Request Desk inbox. Each request is a conversation with the member: reply and
 * set the status, edit or delete any message, edit or delete the request, or lock
 * further member replies. Requests waiting on the team come first. Admin only.
 */
const STATUS_BADGE: Record<string, string> = {
  NEW: "adm-badge-gold",
  IN_PROGRESS: "req-badge-progress",
  DONE: "pay-status-ok",
  DECLINED: "adm-badge-mute",
};

const views = [
  { value: "", label: "All requests" },
  { value: "waiting", label: "Waiting for reply" },
  { value: "progress", label: "Working on it" },
  { value: "done", label: "Done" },
  { value: "declined", label: "Not possible" },
] as const;

function ago(d: Date, now: Date) {
  const m = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (m < 60) return m <= 1 ? "just now" : `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.floor(h / 24);
  return days < 30 ? `${days} day${days === 1 ? "" : "s"} ago` : formatDate(d);
}

function initials(name: string) {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

/**
 * The Request Desk inbox. Each request is a conversation with the member: reply and
 * set the status, edit or delete any message, edit or delete the request, or lock
 * further member replies. Requests waiting on the team come first. Admin only.
 */
export default async function AdminRequests({ searchParams }: PageProps<"/admin/requests">) {
  await requireAdmin();
  const sp = await searchParams;
  const show = views.some((v) => v.value && v.value === sp.show) ? (sp.show as string) : "";
  const now = new Date();
  const requests = await db.conciergeRequest.findMany({
    orderBy: { updatedAt: "desc" },
    take: 200,
    include: {
      user: { select: { name: true, email: true, contact: true, field: { select: { name: true } } } },
      messages: { orderBy: { createdAt: "asc" }, include: { photo: { select: { id: true, width: true, height: true } } } },
    },
  });
  const rank = (r: (typeof requests)[number]) => (r.needsTeam && !r.repliesLocked ? 0 : r.status === "NEW" || r.status === "IN_PROGRESS" ? 1 : 2);
  const sorted = [...requests].sort((a, b) => rank(a) - rank(b));
  const label = copy.app.concierge.status;
  const matches = (r: (typeof requests)[number], v: string) =>
    v === "waiting"
      ? rank(r) === 0
      : v === "progress"
        ? r.status === "IN_PROGRESS"
        : v === "done"
          ? r.status === "DONE"
          : v === "declined"
            ? r.status === "DECLINED"
            : true;
  const shown = sorted.filter((r) => matches(r, show));
  const count = (v: string) => requests.filter((r) => matches(r, v)).length;
  const waiting = count("waiting");

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">Member concierge</p>
          <h1 className="mt-1">Request Desk</h1>
          <p className="mt-1 max-w-3xl text-mute">
            Members see your replies and the status in the app, and can reply back unless you lock replies. Requests waiting for you come first.
          </p>
        </div>
      </div>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {views.slice(1).map((v) => (
          <li key={v.value}>
            <Link
              href={show === v.value ? "/admin/requests" : `/admin/requests?show=${v.value}`}
              className={`card adm-tile ${show === v.value ? "adm-tile-on" : ""} ${v.value === "waiting" && waiting > 0 && show !== "waiting" ? "pay-stat-alert" : ""}`}
              aria-current={show === v.value ? "page" : undefined}
            >
              <span className="pay-eyebrow">{v.label}</span>
              <span className="mt-2 block text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums text-ink">{count(v.value)}</span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-sm text-mute">
        {shown.length} request{shown.length === 1 ? "" : "s"}
        {show && (
          <>
            {" · "}
            {views.find((v) => v.value === show)?.label.toLowerCase()} ·{" "}
            <Link href="/admin/requests" className="link">
              Show all
            </Link>
          </>
        )}
      </p>

      {shown.length === 0 ? (
        <div className="pay-empty mt-4">
          <span aria-hidden className="pay-empty-mark">
            ✓
          </span>
          <p className="font-medium text-ink">{requests.length ? "Nothing here" : "No requests yet"}</p>
          <p className="text-sm text-mute">{requests.length ? "No requests match this view." : "Requests members send from the app appear here."}</p>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {shown.map((r) => {
            const who = r.user.name ?? r.user.email;
            const isWaiting = rank(r) === 0;
            const facts = [r.city, r.date, r.people ? `${r.people} ${r.people === 1 ? "person" : "people"}` : null].filter(Boolean) as string[];
            return (
              <li key={r.id} id={`r-${r.id}`} className={`card req-card scroll-mt-24 ${isWaiting ? "req-card-waiting" : ""}`}>
                <details open={isWaiting}>
                  <summary className="req-summary">
                    <span aria-hidden className="pay-avatar">
                      {initials(who)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{r.category}</span>
                        <span className={`pay-status ${STATUS_BADGE[r.status] ?? "adm-badge-mute"}`}>{label[r.status]}</span>
                        {isWaiting && <span className="pay-status req-badge-new">{r.messages.length ? "Member replied" : "New"}</span>}
                        {r.repliesLocked && <span className="pay-status adm-badge-mute">Replies locked</span>}
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-mute">
                        {who} · {r.details}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-mute">
                      <span title={when(r.updatedAt)}>{ago(r.updatedAt, now)}</span>
                      {r.messages.length > 0 && (
                        <span className="req-count" title={`${r.messages.length} messages`}>
                          {r.messages.length}
                        </span>
                      )}
                      <svg aria-hidden className="req-chevron" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path d="m6 8 4 4 4-4" />
                      </svg>
                    </span>
                  </summary>

                  <div className="req-body">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-mute">
                      <span>{r.user.field?.name ?? "No field"}</span>
                      <a href={`mailto:${r.user.email}`} className="link">
                        {r.user.email}
                      </a>
                      {r.user.contact && r.user.contact !== r.user.email && <span>{r.user.contact}</span>}
                    </div>

                    <div className="req-request mt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="pay-eyebrow">Request · {when(r.createdAt)}</p>
                        {facts.length > 0 && (
                          <span className="flex flex-wrap gap-1.5">
                            {facts.map((f) => (
                              <span key={f} className="pay-tag">
                                {f}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 whitespace-pre-line text-ink">{r.details}</p>
                      <details className="req-edit mt-2">
                        <summary className="link cursor-pointer text-xs">Edit request</summary>
                        <EditRequestForm request={{ id: r.id, category: r.category, details: r.details, city: r.city, date: r.date, people: r.people }} />
                      </details>
                    </div>

                    {r.messages.length > 0 && (
                      <ol className="req-thread mt-4">
                        {r.messages.map((m) => (
                          <MessageItem key={m.id} message={{ id: m.id, body: m.body, fromTeam: m.fromTeam, when: when(m.createdAt), edited: !!m.editedAt, photo: m.photo }} />
                        ))}
                      </ol>
                    )}

                    <ReplyForm id={r.id} status={r.status} />

                    <div className="req-foot">
                      <LockButton id={r.id} locked={r.repliesLocked} />
                      <DeleteRequestButton id={r.id} />
                    </div>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
