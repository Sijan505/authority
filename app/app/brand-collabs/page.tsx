import Link from "next/link";
import { MembersLocked } from "@/components/MembersLocked";
import { collabText as t } from "@/content/brand-collabs";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { COLLAB_SECTIONS, collabSectionKeys, isCollabOpen, isCollabSection, sectionOf, type CollabSection } from "@/lib/brand-collabs";
import { visibleCollabWhere } from "@/lib/brand-collab-access";
import { db } from "@/lib/db";

export const metadata = { title: "Brand collabs" };

const DAY = 86_400_000;
const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kathmandu" });

function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <header className="pt-[calc(env(safe-area-inset-top)+0.75rem)]">
      <div className="mx-auto flex max-w-xl items-center justify-between px-[18px] pb-3">
        <p className="font-serif text-[1rem] tracking-[0.24em]">{copy.brand.wordmark}</p>
        {right}
      </div>
    </header>
  );
}

/** Brand collabs in Gaas, Baas and Kapas: the three side by side, or one of them in full. Members and admins. */
export default async function BrandCollabsPage({ searchParams }: PageProps<"/app/brand-collabs">) {
  const viewer = await requireAppAccess();
  if (viewer.plan !== "PRO" && !viewer.isAdmin) {
    return (
      <main>
        <TopBar />
        <MembersLocked signedIn admin={false} callbackUrl="/app/brand-collabs" />
      </main>
    );
  }

  const sp = await searchParams;
  const pick: CollabSection | null = isCollabSection(sp.s) ? sp.s : null;
  const now = new Date();
  const rows = await db.brandCollab.findMany({
    where: { status: { not: "draft" }, ...visibleCollabWhere(viewer), ...(pick ? { section: pick } : {}) },
    orderBy: { createdAt: "desc" },
    take: 90,
    include: { _count: { select: { interests: true } }, interests: { where: { userId: viewer.user.id }, select: { id: true } } },
  });
  // Open ones first; closed ones stay a while below, then drop off.
  const recent = new Date(now.getTime() - 60 * DAY);
  const list = [...rows.filter((c) => isCollabOpen(c, now)), ...rows.filter((c) => !isCollabOpen(c, now) && c.updatedAt > recent)];
  const groups = (pick ? [pick] : collabSectionKeys).map((k) => ({ key: k, items: list.filter((c) => sectionOf(c.section) === k) }));

  return (
    <main className="pb-12">
      <TopBar
        right={
          viewer.isAdmin ? (
            <Link href="/admin/brand-collabs/new" className="text-[0.8125rem] font-semibold text-tika">
              + New
            </Link>
          ) : viewer.user.city ? (
            <span className="text-[0.8125rem] text-mute">{viewer.user.city}</span>
          ) : undefined
        }
      />
      <div className="mx-auto max-w-xl space-y-4 px-[18px] pt-1">
        <h1 className="!font-sans text-[1.25rem] !font-bold">{t.name}</h1>

        <nav aria-label="Sections" className="grid grid-cols-3 gap-1.5 rounded-2xl bg-paper p-[5px] shadow-[inset_0_0_0_1px_var(--color-line)]">
          {collabSectionKeys.map((k) => {
            const on = pick === k;
            const sec = COLLAB_SECTIONS[k];
            return (
              <Link
                key={k}
                href={on ? "/app/brand-collabs" : `/app/brand-collabs?s=${k}`}
                aria-current={on ? "page" : undefined}
                className={`rounded-xl px-1 py-2.5 text-center text-[0.84375rem] font-bold transition-colors ${on ? sec.solid : "text-mute hover:bg-gold-pale/30"}`}
              >
                {sec.name}
                <small className={`mt-px block text-[0.65625rem] font-medium ${on ? "text-white/80" : "text-mute/70"}`}>{sec.sub}</small>
              </Link>
            );
          })}
        </nav>

        {groups.map(({ key, items }) => {
          const sec = COLLAB_SECTIONS[key];
          const shown = pick ? items : items.slice(0, 3);
          return (
            <section key={key} aria-labelledby={`sec-${key}`} className="space-y-2">
              <div className="flex items-center justify-between pt-1">
                <h2 id={`sec-${key}`} className="!font-sans text-[0.6875rem] !font-bold tracking-[0.14em] text-ink/85 uppercase">
                  {sec.name} · {sec.sub}
                </h2>
                {!pick && items.length > 3 && (
                  <Link href={`/app/brand-collabs?s=${key}`} className="text-[0.75rem] text-mute hover:text-ink">
                    See all
                  </Link>
                )}
              </div>
              {shown.length === 0 ? (
                <p className="rounded-[18px] bg-paper px-4 py-4 text-[0.8125rem] text-mute shadow-[inset_0_0_0_1px_var(--color-line)]">{t.emptyFilter}</p>
              ) : (
                <ul className="space-y-2">
                  {shown.map((c) => {
                    const open = isCollabOpen(c, now);
                    const mine = c.interests.length > 0;
                    const soon = open && c.deadline && c.deadline.getTime() - now.getTime() < 14 * DAY;
                    return (
                      <li key={c.id}>
                        <Link
                          href={`/app/brand-collabs/${c.id}`}
                          className={`flex items-center gap-3 rounded-[18px] bg-paper p-3 shadow-[inset_0_0_0_1px_var(--color-line)] transition-colors hover:bg-gold-pale/20 ${open ? "" : "opacity-60"}`}
                        >
                          {c.photoPath ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={`/api/brand-collab-photo/${c.id}?v=${c.updatedAt.getTime()}`} alt="" className="h-[46px] w-[46px] shrink-0 rounded-[14px] object-cover" loading="lazy" />
                          ) : (
                            <span className={`grid h-[46px] w-[46px] shrink-0 place-items-center rounded-[14px] font-serif text-[1.125rem] ${sec.solid}`}>{c.brand.charAt(0).toUpperCase()}</span>
                          )}
                          <span className="min-w-0 flex-1">
                            <b className="block truncate text-[0.875rem] font-semibold">{c.brand}</b>
                            <span className="mt-0.5 block truncate text-[0.75rem] text-mute">{[c.offer || c.title, c.city].filter(Boolean).join(" · ")}</span>
                          </span>
                          <span className="shrink-0 text-[0.71875rem] font-bold whitespace-nowrap text-ink/85">
                            {!open ? t.closed : mine ? `✓ ${t.youreIn}` : soon ? `Closes ${short(c.deadline!)}` : c._count.interests > 0 ? t.interested(c._count.interests) : c.deadline ? `Until ${short(c.deadline)}` : ""}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
