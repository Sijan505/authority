import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { ProblemForm } from "@/components/ProblemForm";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";

export const metadata = { title: "Report a problem" };

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });

/** Account → Report a problem: the form, then the member's own past reports and the team's replies. */
export default async function ReportProblemPage({ searchParams }: PageProps<"/app/account/report">) {
  const viewer = await requireAppAccess();
  const t = copy.problems;
  const sp = await searchParams;
  const from = typeof sp.from === "string" && sp.from.startsWith("/") && !sp.from.startsWith("//") ? sp.from.slice(0, 300) : "";
  const past = await db.problemReport.findMany({
    where: { userId: viewer.user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, category: true, message: true, status: true, adminNote: true, createdAt: true },
  });

  return (
    <main>
      <AppHeader label={copy.app.account.heading} title={t.title} />
      <div className="mx-auto max-w-xl px-5 pt-5 pb-12">
        <Link href="/app/account" className="text-[0.875rem] text-mute hover:text-ink">
          ‹ {copy.app.account.heading}
        </Link>
        <p className="mt-3 mb-5 text-[0.9375rem] text-mute">{t.intro}</p>
        <ProblemForm from={from} />

        {past.length > 0 && (
          <section aria-labelledby="past-h" className="mt-10">
            <h2 id="past-h" className="ed-kicker mb-2 px-1">
              {t.past}
            </h2>
            <ul className="ed-card divide-y divide-line">
              {past.map((r) => (
                <li key={r.id} className="p-4">
                  <div className="flex items-center justify-between gap-3 text-[0.75rem]">
                    <span className="text-mute">
                      {t.categories.find((c) => c.value === r.category)?.label ?? r.category} · {day.format(r.createdAt)}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 font-medium ${r.status === "RESOLVED" ? "bg-[#2e9e5b]/15 text-[#1f7a43]" : "bg-gold-pale text-tika"}`}>
                      {r.status === "RESOLVED" ? t.resolved : t.open}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-3 text-[0.9375rem] whitespace-pre-line">{r.message}</p>
                  {r.adminNote && (
                    <div className="mt-3 rounded-lg bg-gold-pale/50 p-3 text-[0.875rem]">
                      <p className="ed-kicker text-tika">{t.reply}</p>
                      <p className="mt-1 whitespace-pre-line">{r.adminNote}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
