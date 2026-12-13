import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { chatDivider } from "@/components/chat";
import { SignInButton } from "@/components/AuthButtons";
import { AdminLocked } from "@/components/MembersLocked";
import { conciergeCategories } from "@/config/site";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { ConciergeForm } from "./ConciergeForm";
import { CategoryIcon } from "./icons";

export const metadata = { title: "Concierge" };

const tone: Record<string, string> = {
  NEW: "bg-gold-pale text-mute",
  IN_PROGRESS: "bg-tika/10 text-tika",
  DONE: "bg-ink text-ivory",
  DECLINED: "bg-gold-pale text-mute line-through decoration-1",
};

/** The Request Desk: members send a request; the team's reply and status show below. */
export default async function ConciergePage({ searchParams }: PageProps<"/app/concierge">) {
  const viewer = await requireAppAccess();
  const t = copy.app.concierge;
  const member = viewer?.plan === "PRO";
  const { c } = await searchParams;
  const initial = conciergeCategories.find((x) => x === c) ?? conciergeCategories[0];

  const requests = member
    ? await db.conciergeRequest.findMany({
        where: { userId: viewer!.user.id },
        orderBy: { updatedAt: "desc" },
        take: 30,
        include: { messages: { orderBy: { createdAt: "desc" }, take: 1, include: { photo: { select: { id: true } } } } },
      })
    : [];

  return (
    <main>
      <AppHeader label={t.eyebrow} title={t.heading}>
        <p className="mt-2 text-mute">{t.intro}</p>
      </AppHeader>

      <div className="mx-auto max-w-xl px-5 pt-6 pb-10">
        {member ? (
          <ConciergeForm key={initial} initialCategory={initial} />
        ) : (
          <div className="ed-card p-6 text-center">
            <span className="ed-lock-badge">
              <CategoryIcon category="Experiences" className="h-5 w-5" />
            </span>
            <p className="mx-auto mt-4 max-w-xs text-mute">{viewer?.isAdmin ? copy.app.adminLocked : t.locked}</p>
            <div className="mt-5">
              {viewer?.isAdmin ? (
                <AdminLocked />
              ) : viewer ? (
                <Link href="/dashboard/membership" className="btn w-full !rounded-full">
                  {copy.app.join.cta}
                </Link>
              ) : (
                <SignInButton label={copy.app.guest.signIn} callbackUrl="/app/concierge" className="btn w-full !rounded-full" />
              )}
            </div>
          </div>
        )}

        {member && (
          <section id="requests" aria-labelledby="requests-h" className="mt-10 scroll-mt-6">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 id="requests-h" className="font-serif text-[1.5rem]">
                {t.yours}
              </h2>
              {requests.length > 0 && <span className="text-[0.8125rem] text-mute tabular-nums">{requests.length}</span>}
            </div>
            {requests.length === 0 ? (
              <p className="ed-card p-5 text-center text-mute">{t.none}</p>
            ) : (
              <ul className="ed-card divide-y divide-line overflow-hidden">
                {requests.map((r) => {
                  const last = r.messages[0];
                  return (
                    <li key={r.id}>
                      <Link href={`/app/concierge/${r.id}`} className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-gold-pale/40">
                        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${r.memberUnread ? "bg-tika text-paper" : "bg-gold-pale text-tika"}`}>
                          <CategoryIcon category={r.category} className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className={`truncate ${r.memberUnread ? "font-medium" : ""}`}>{r.category}</span>
                            <span className="shrink-0 text-[0.75rem] text-mute">{chatDivider(r.updatedAt)}</span>
                          </span>
                          <span className="mt-0.5 flex items-center gap-2">
                            <span className={`min-w-0 flex-1 truncate text-[0.875rem] ${r.memberUnread ? "font-medium text-ink" : "text-mute"}`}>
                              {last ? `${last.fromTeam ? copy.social.teamShort : copy.social.you}: ${last.body || (last.photo ? `📷 ${copy.social.photoPreview}` : "")}` : r.details}
                            </span>
                            {r.memberUnread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-tika" aria-label={t.newReply} />}
                          </span>
                          <span className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[0.6875rem] font-medium ${tone[r.status]}`}>{t.status[r.status]}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
