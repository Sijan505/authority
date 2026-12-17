import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { MembersLocked } from "@/components/MembersLocked";
import { collabText as t } from "@/content/brand-collabs";
import { requireAppAccess } from "@/lib/access";
import { COLLAB_CATEGORIES, collabCategoryKeys, formatDeadline, isCollabCategory, isCollabOpen } from "@/lib/brand-collabs";
import { db } from "@/lib/db";

export const metadata = { title: "Brand collabs" };

const chip = (on: boolean) =>
  `inline-flex h-8 shrink-0 items-center rounded-full px-3 text-[0.8125rem] whitespace-nowrap transition-colors ${on ? "bg-ink text-ivory" : "bg-paper text-ink/85 shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-gold-pale/40"}`;

/** Work with brands that Authority posts: the four options to filter by, open collabs first. Members and admins. */
export default async function BrandCollabsPage({ searchParams }: PageProps<"/app/brand-collabs">) {
  const viewer = await requireAppAccess();
  if (viewer.plan !== "PRO" && !viewer.isAdmin) {
    return (
      <main>
        <AppHeader label={t.label} title={t.name} />
        <MembersLocked signedIn admin={false} callbackUrl="/app/brand-collabs" />
      </main>
    );
  }

  const sp = await searchParams;
  const pick = isCollabCategory(sp.c) ? sp.c : null;
  const now = new Date();
  const rows = await db.brandCollab.findMany({
    where: { status: { not: "draft" }, ...(pick ? { category: pick } : {}) },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { _count: { select: { interests: true } }, interests: { where: { userId: viewer.user.id }, select: { id: true } } },
  });
  // Open ones first; closed ones stay listed below for a while, then drop off.
  const recent = new Date(now.getTime() - 60 * 86_400_000);
  const open = rows.filter((c) => isCollabOpen(c, now));
  const closed = rows.filter((c) => !isCollabOpen(c, now) && c.updatedAt > recent);
  const list = [...open, ...closed];

  return (
    <main className="pb-12">
      <AppHeader
        label={t.label}
        title={t.name}
        right={
          viewer.isAdmin ? (
            <Link href="/admin/brand-collabs/new" aria-label="New collab" className="grid h-9 w-9 place-items-center rounded-full bg-paper shadow-[inset_0_0_0_1px_var(--color-line)]">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </Link>
          ) : undefined
        }
      />
      <div className="mx-auto max-w-xl px-4">
        <nav aria-label="Options" className="swipe-rail -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
          <Link href="/app/brand-collabs" aria-current={pick ? undefined : "page"} className={chip(!pick)}>
            {t.all}
          </Link>
          {collabCategoryKeys.map((k) => (
            <Link key={k} href={`/app/brand-collabs?c=${k}`} aria-current={pick === k ? "page" : undefined} className={chip(pick === k)}>
              {COLLAB_CATEGORIES[k].label}
            </Link>
          ))}
        </nav>

        {list.length === 0 ? (
          <p className="mt-10 text-center text-mute">{pick ? t.emptyFilter : t.empty}</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {list.map((c) => {
              const isOpen = isCollabOpen(c, now);
              const mine = c.interests.length > 0;
              return (
                <li key={c.id}>
                  <Link
                    href={`/app/brand-collabs/${c.id}`}
                    className={`block overflow-hidden rounded-[14px] bg-paper shadow-[0_0_0_0.5px_var(--color-line)] transition-colors hover:bg-gold-pale/20 ${isOpen ? "" : "opacity-60"}`}
                  >
                    {c.photoPath && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/brand-collab-photo/${c.id}?v=${c.updatedAt.getTime()}`} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
                    )}
                    <div className="p-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="rounded-full bg-gold-pale/70 px-2.5 py-0.5 text-[0.6875rem] font-medium tracking-wide text-brown">
                          {isCollabCategory(c.category) ? COLLAB_CATEGORIES[c.category].short : c.category}
                        </span>
                        {!isOpen ? (
                          <span className="text-[0.75rem] text-mute">{t.closed}</span>
                        ) : mine ? (
                          <span className="text-[0.75rem] font-medium text-ink">✓ {t.youreIn}</span>
                        ) : c._count.interests > 0 ? (
                          <span className="text-[0.75rem] text-mute">{t.interested(c._count.interests)}</span>
                        ) : null}
                      </div>
                      <p className="mt-3 text-[0.6875rem] tracking-[0.22em] text-mute uppercase">{c.brand}</p>
                      <h2 className="mt-1 !font-sans text-[1.0625rem] leading-snug !font-semibold text-ink">{c.title}</h2>
                      {(c.city || c.deadline) && (
                        <p className="mt-1.5 text-[0.8125rem] text-mute">{[c.city, c.deadline && isOpen ? t.deadline(formatDeadline(c.deadline)) : null].filter(Boolean).join(" · ")}</p>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
