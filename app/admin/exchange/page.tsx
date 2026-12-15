import Link from "next/link";
import { copy } from "@/content/copy";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { ResolveExchangeReportForm, ReviewExchangeForms } from "./forms";

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kathmandu" });
const poster = { id: true, name: true, username: true } as const;

/** Admin → The Exchange: posts waiting for review (oldest first), open reports, and recent decisions. */
export default async function AdminExchange() {
  await requireAdmin();
  const t = copy.exchange;
  const [pending, reports, recent, live] = await Promise.all([
    db.exchangePost.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      include: { user: { select: poster }, field: { select: { name: true } }, photo: { select: { id: true } } },
    }),
    db.exchangeReport.findMany({
      where: { status: "OPEN" },
      orderBy: { createdAt: "asc" },
      include: {
        reporter: { select: poster },
        post: { select: { id: true, title: true, description: true, user: { select: poster } } },
        interest: { select: { id: true, sender: { select: poster }, post: { select: { title: true, user: { select: poster } } } } },
      },
    }),
    db.exchangePost.findMany({
      where: { status: { in: ["APPROVED", "REJECTED", "REMOVED"] } },
      orderBy: { reviewedAt: "desc" },
      take: 15,
      include: { user: { select: poster }, reviewedBy: { select: { name: true } } },
    }),
    db.exchangePost.count({ where: { status: "APPROVED", expiresAt: { gt: new Date() } } }),
  ]);
  const who = (u: { name: string | null; username: string | null }) => u.name ?? (u.username ? `@${u.username}` : "Member");

  return (
    <>
      <div>
        <h1 className="text-3xl font-medium text-brown">{t.name}</h1>
        <p className="mt-1 text-mute">
          Members&apos; &ldquo;Open to collab&rdquo; posts. Nothing appears until you approve it; approved posts stay up for 30 days. {live} live now.
        </p>
      </div>

      <section aria-labelledby="x-pending" className="mt-8">
        <h2 id="x-pending" className="text-xl font-medium text-brown">
          Waiting for review{pending.length ? ` (${pending.length})` : ""}
        </h2>
        {pending.length === 0 ? (
          <p className="card mt-3 text-center text-mute">Nothing to review.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {pending.map((p) => (
              <li key={p.id} className="card">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium text-ink">
                    <Link href={`/admin/members/${p.user.id}`} className="hover:underline">
                      {who(p.user)}
                    </Link>
                    <span className="adm-badge-gold pay-status ml-2">{p.field.name}</span>
                  </p>
                  <span className="text-sm text-mute">{when.format(p.createdAt)}</span>
                </div>
                <h3 className="mt-3 text-lg font-medium">{p.title}</h3>
                <p className="mt-1 whitespace-pre-line">{p.description}</p>
                {p.photo && (
                  // Admin-only photo from our own route.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/exchange-photo/${p.photo.id}?size=small`} alt="The post's photo" className="mt-3 max-h-56 rounded-lg border border-line" />
                )}
                <div className="mt-4">
                  <ReviewExchangeForms postId={p.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="x-reports" className="mt-10">
        <h2 id="x-reports" className="text-xl font-medium text-brown">
          Reports{reports.length ? ` (${reports.length})` : ""}
        </h2>
        {reports.length === 0 ? (
          <p className="card mt-3 text-center text-mute">No open reports.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {reports.map((r) => (
              <li key={r.id} className="card">
                <p className="text-sm text-mute">
                  {who(r.reporter)} reported {r.post ? "a post" : "an interest request"} · {when.format(r.createdAt)}
                </p>
                <p className="mt-2">
                  <span className="font-medium">Reason:</span> {r.reason}
                </p>
                {r.post && (
                  <div className="mt-3 rounded-lg bg-gold-pale/40 p-3">
                    <p className="font-medium">{r.post.title}</p>
                    <p className="mt-1 text-sm whitespace-pre-line">{r.post.description}</p>
                    <p className="mt-1 text-sm text-mute">By {who(r.post.user)}</p>
                  </div>
                )}
                {r.interest && (
                  <p className="mt-3 rounded-lg bg-gold-pale/40 p-3 text-sm">
                    {who(r.interest.sender)} → {who(r.interest.post.user)}&apos;s post &ldquo;{r.interest.post.title}&rdquo;
                  </p>
                )}
                <div className="mt-4">
                  <ResolveExchangeReportForm reportId={r.id} isPost={!!r.post} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="x-recent" className="mt-10">
        <h2 id="x-recent" className="text-xl font-medium text-brown">
          Recent decisions
        </h2>
        {recent.length === 0 ? (
          <p className="card mt-3 text-center text-mute">None yet.</p>
        ) : (
          <ul className="card mt-3 divide-y divide-line !p-0">
            {recent.map((p) => (
              <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{p.title}</span> <span className="text-mute">· {who(p.user)}</span>
                  {p.status === "REJECTED" && p.rejectReason && <span className="block text-mute">Reason: {p.rejectReason}</span>}
                </span>
                <span className="text-mute">
                  {t.status[p.status as "APPROVED" | "REJECTED" | "REMOVED"]}
                  {p.reviewedBy?.name ? ` by ${p.reviewedBy.name}` : ""}
                  {p.reviewedAt ? `, ${when.format(p.reviewedAt)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
