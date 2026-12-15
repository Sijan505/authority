import Link from "next/link";
import { copy } from "@/content/copy";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { ResolveProblemForm } from "./forms";

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kathmandu" });

/** Members' problem reports (Account → Report a problem): open ones first, oldest at the top. */
export default async function AdminProblems({ searchParams }: PageProps<"/admin/problems">) {
  await requireAdmin();
  const sp = await searchParams;
  const show = sp.show === "resolved" ? "resolved" : "open";
  const t = copy.problems;

  const [reports, openCount] = await Promise.all([
    db.problemReport.findMany({
      where: { status: show === "open" ? "OPEN" : "RESOLVED" },
      orderBy: { createdAt: show === "open" ? "asc" : "desc" },
      take: 100,
      include: {
        user: { select: { id: true, name: true, username: true, email: true } },
        resolvedBy: { select: { name: true } },
      },
    }),
    db.problemReport.count({ where: { status: "OPEN" } }),
  ]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-medium text-brown">Problems</h1>
          <p className="mt-1 text-mute">
            What members reported from Account → Report a problem, and alerts from the site itself (such as the database filling up). Resolving a member&apos;s report tells them, with your note.
          </p>
        </div>
      </div>

      <nav className="mt-6 flex gap-2" aria-label="Filter">
        <Link href="/admin/problems" className={`btn btn-sm ${show === "open" ? "" : "btn-alt"}`}>
          Open{openCount ? ` (${openCount})` : ""}
        </Link>
        <Link href="/admin/problems?show=resolved" className={`btn btn-sm ${show === "resolved" ? "" : "btn-alt"}`}>
          Resolved
        </Link>
      </nav>

      {reports.length === 0 ? (
        <p className="card mt-6 text-center text-mute">{show === "open" ? "No open problems. 🎉" : "Nothing resolved yet."}</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {reports.map((r) => {
            const contact = r.user && !r.user.email.endsWith(".invalid") ? r.user.email : null;
            return (
              <li key={r.id} className="card">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  {r.user ? (
                    <p className="font-medium text-ink">
                      <Link href={`/admin/members/${r.user.id}`} className="hover:underline">
                        {r.user.name ?? r.user.username ?? "Member"}
                      </Link>
                      {r.user.username && <span className="ml-1.5 font-mono text-sm text-mute">@{r.user.username}</span>}
                    </p>
                  ) : (
                    // Raised by the site itself, e.g. the database storage alert (lib/db-usage.ts).
                    <p className="font-medium text-error">AUTHORITY system alert</p>
                  )}
                  <span className="text-sm text-mute">{when.format(r.createdAt)}</span>
                </div>
                <p className="mt-1 text-sm">
                  <span className="adm-badge-gold pay-status">{r.category === "storage" ? "Database storage" : (t.categories.find((c) => c.value === r.category)?.label ?? r.category)}</span>
                  <span className="ml-2 text-mute">
                    {r.device}
                    {r.page && (
                      <>
                        {" · from "}
                        <Link href={r.page} className="underline">
                          {r.page}
                        </Link>
                      </>
                    )}
                  </span>
                </p>
                <p className="mt-3 whitespace-pre-line">{r.message}</p>
                {contact && (
                  <p className="mt-2 text-sm">
                    <a href={`mailto:${contact}?subject=${encodeURIComponent("Your report to Authority")}`} className="text-tika underline">
                      Email {contact}
                    </a>
                  </p>
                )}
                {r.status === "RESOLVED" && (
                  <p className="mt-3 text-sm text-mute">
                    Resolved{r.resolvedBy?.name ? ` by ${r.resolvedBy.name}` : ""}
                    {r.resolvedAt ? `, ${when.format(r.resolvedAt)}` : ""}
                    {r.adminNote && (
                      <>
                        : <span className="text-ink">“{r.adminNote}”</span>
                      </>
                    )}
                  </p>
                )}
                <div className="mt-4 border-t border-line pt-4">
                  <ResolveProblemForm id={r.id} resolved={r.status === "RESOLVED"} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
