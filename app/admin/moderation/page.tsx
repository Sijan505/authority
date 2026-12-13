import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { requireAdmin } from "@/lib/access";
import { commentPhotoUrl, postPhotoUrl } from "@/lib/comment-photos";
import { db } from "@/lib/db";
import { ModerationForm } from "../forms";

const DAY = 86_400_000;

const ACTION = {
  remove: { label: "Content removed", badge: "adm-badge-gold" },
  suspend: { label: "Removed + suspended", badge: "pay-status-no" },
  dismiss: { label: "Dismissed", badge: "adm-badge-mute" },
} as Record<string, { label: string; badge: string }>;

function ago(d: Date, now: Date) {
  const h = Math.floor((now.getTime() - d.getTime()) / 3_600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h} h ago`;
  const days = Math.floor(h / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function initials(name: string) {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export default async function AdminModeration() {
  await requireAdmin();
  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * DAY);
  const [open, recent, resolved30, dismissed30, suspended30] = await Promise.all([
    db.report.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "asc" },
      include: {
        reporter: { select: { name: true, email: true } },
        comment: { include: { user: { select: { name: true, email: true } }, article: { select: { title: true, slug: true } }, photo: { select: { id: true } } } },
        post: { include: { user: { select: { name: true, email: true } }, field: { select: { name: true } }, photo: { select: { id: true } } } },
      },
    }),
    db.auditLog.findMany({
      where: { action: { startsWith: "moderation." } },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { actor: { select: { name: true, email: true } } },
    }),
    db.report.count({ where: { status: "RESOLVED", resolvedAt: { gte: since30 } } }),
    db.report.count({ where: { status: "DISMISSED", resolvedAt: { gte: since30 } } }),
    db.auditLog.count({ where: { action: "moderation.suspend", createdAt: { gte: since30 } } }),
  ]);
  const oldest = open[0];

  const tiles = [
    { label: "Open reports", value: open.length, note: oldest ? `Oldest ${ago(oldest.createdAt, now)}` : "Nothing waiting", alert: open.length > 0 },
    { label: "Content removed · 30 days", value: resolved30, note: "Reports acted on" },
    { label: "Dismissed · 30 days", value: dismissed30, note: "Reports with no action needed" },
    { label: "Suspensions · 30 days", value: suspended30, note: "Authors suspended from reports" },
  ];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">Community</p>
          <h1 className="mt-1">Moderation</h1>
          <p className="mt-1 max-w-3xl text-mute">
            Comments and discussion posts members have reported, oldest first. Removing hides the content everywhere; suspending also stops the author
            signing in.
          </p>
        </div>
        <Link href="/admin/members?status=suspended" className="btn-ghost">
          Suspended members
        </Link>
      </div>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.label} className={`card pay-stat ${t.alert ? "pay-stat-alert" : ""}`}>
            <p className="pay-eyebrow">{t.label}</p>
            <p className="mt-2 text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums text-ink">{t.value}</p>
            <p className="mt-2 text-sm text-mute">{t.note}</p>
          </li>
        ))}
      </ul>

      <section aria-labelledby="open" className="mt-12">
        <div className="flex items-center gap-3">
          <h2 id="open" className="text-xl">
            Open reports
          </h2>
          <span className="pay-count">{open.length}</span>
        </div>

        {open.length === 0 ? (
          <div className="pay-empty mt-4">
            <span aria-hidden className="pay-empty-mark">
              ✓
            </span>
            <p className="font-medium text-ink">No open reports</p>
            <p className="text-sm text-mute">Reported comments and posts appear here.</p>
          </div>
        ) : (
          <ul className="mt-4 space-y-4">
            {open.map((r) => {
              const target = r.comment ?? r.post;
              const author = target ? (target.user.name ?? target.user.email) : "Unknown";
              return (
                <li key={r.id} className="card pay-card">
                  <div className="pay-card-body">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="pay-tag pay-tag-gold">{r.comment ? "Comment" : "Discussion post"}</span>
                        <span className="text-mute">
                          {r.comment ? (
                            <>
                              on{" "}
                              <a href={`/articles/${r.comment.article.slug}`} target="_blank" rel="noopener noreferrer" className="link">
                                {r.comment.article.title}
                              </a>
                            </>
                          ) : (
                            <>in {r.post?.field.name}</>
                          )}
                        </span>
                      </div>
                      <span className="text-xs text-mute" title={formatDate(r.createdAt)}>
                        Reported {ago(r.createdAt, now)}
                      </span>
                    </div>

                    <div className="mod-reason mt-4">
                      <p className="pay-eyebrow">Reason · from {r.reporter.name ?? r.reporter.email}</p>
                      <p className="mt-1 text-ink">{r.reason}</p>
                    </div>

                    {target && (
                      <figure className="mod-quote mt-4">
                        <figcaption className="flex items-center gap-2">
                          <span aria-hidden className="mod-avatar">
                            {initials(author)}
                          </span>
                          <span className="text-sm font-semibold text-ink">{author}</span>
                          <span className="text-xs text-mute">wrote {formatDate(target.createdAt)}</span>
                        </figcaption>
                        <blockquote className="mt-2 whitespace-pre-line text-sm text-ink">
                          {target.removedAt ? <em className="text-mute">Already removed</em> : target.body}
                        </blockquote>
                        {"photo" in target && target.photo && (
                          // The reported comment's or post's photo, so moderators see everything that was posted.
                          <a href={(r.comment ? commentPhotoUrl : postPhotoUrl)(target.photo.id)} target="_blank" rel="noopener" className="mt-3 block w-fit">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={(r.comment ? commentPhotoUrl : postPhotoUrl)(target.photo.id, true)} alt="Photo attached to the reported content" className="max-h-48 rounded-lg border border-line" />
                          </a>
                        )}
                      </figure>
                    )}
                  </div>

                  <div className="pay-card-action">
                    <p className="pay-eyebrow mb-3">Decision</p>
                    <ModerationForm reportId={r.id} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="recent" className="mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="recent" className="text-xl">
            Recent decisions
          </h2>
          <p className="text-sm text-mute">The last {recent.length}</p>
        </div>
        {recent.length === 0 ? (
          <p className="mt-3 text-mute">No decisions yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="table-admin w-full">
              <thead>
                <tr>
                  <th scope="col">Decision</th>
                  <th scope="col">Content</th>
                  <th scope="col">By</th>
                  <th scope="col">Date</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((a) => {
                  const kind = a.action.replace("moderation.", "");
                  const meta = ACTION[kind] ?? { label: kind, badge: "adm-badge-mute" };
                  return (
                    <tr key={a.id}>
                      <td>
                        <span className={`pay-status ${meta.badge}`}>{meta.label}</span>
                      </td>
                      <td className="capitalize">{a.targetType.replace("_", " ")}</td>
                      <td>{a.actor?.name ?? a.actor?.email ?? "System"}</td>
                      <td className="whitespace-nowrap text-mute">{formatDate(a.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
