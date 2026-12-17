import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { CollabInterest } from "@/components/CollabInterest";
import { MembersLocked } from "@/components/MembersLocked";
import { collabText as t } from "@/content/brand-collabs";
import { requireAppAccess } from "@/lib/access";
import { COLLAB_CATEGORIES, formatDeadline, isCollabCategory, isCollabOpen } from "@/lib/brand-collabs";
import { db } from "@/lib/db";

export const metadata = { title: "Brand collab" };

/** One brand collab: photo, what the brand needs, and "I'm interested". */
export default async function BrandCollabPage({ params }: PageProps<"/app/brand-collabs/[id]">) {
  const viewer = await requireAppAccess();
  const { id } = await params;
  if (viewer.plan !== "PRO" && !viewer.isAdmin) {
    return (
      <main>
        <AppHeader label={t.label} title={t.name} />
        <MembersLocked signedIn admin={false} callbackUrl={`/app/brand-collabs/${id}`} />
      </main>
    );
  }

  const c = await db.brandCollab.findUnique({
    where: { id },
    include: { _count: { select: { interests: true } }, interests: { where: { userId: viewer.user.id }, select: { id: true } } },
  });
  if (!c || (c.status === "draft" && !viewer.isAdmin)) notFound();
  const open = isCollabOpen(c);
  const category = isCollabCategory(c.category) ? COLLAB_CATEGORIES[c.category].label : c.category;

  return (
    <main className="pb-12">
      <div className="mx-auto max-w-xl px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <Link href="/app/brand-collabs" className="inline-flex min-h-10 items-center gap-1.5 text-[0.875rem] text-mute hover:text-ink">
          <svg aria-hidden viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="m12 5-5 5 5 5" />
          </svg>
          {t.back}
        </Link>

        <article className="mt-2 overflow-hidden rounded-[16px] bg-paper shadow-[0_0_0_0.5px_var(--color-line)]">
          {c.photoPath && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/brand-collab-photo/${c.id}?v=${c.updatedAt.getTime()}`} alt="" className="aspect-[4/3] w-full object-cover" />
          )}
          <div className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-gold-pale/70 px-2.5 py-0.5 text-[0.6875rem] font-medium tracking-wide text-brown">{category}</span>
              {!open && <span className="rounded-full bg-line/60 px-2.5 py-0.5 text-[0.6875rem] text-mute">{t.closed}</span>}
            </div>
            <p className="mt-4 text-[0.6875rem] tracking-[0.24em] text-mute uppercase">{c.brand}</p>
            <h1 className="mt-1 !font-sans text-[1.375rem] leading-tight !font-bold text-ink">{c.title}</h1>
            {(c.city || c.deadline) && (
              <p className="mt-2 text-[0.875rem] text-mute">{[c.city, c.deadline ? t.deadline(formatDeadline(c.deadline)) : null].filter(Boolean).join(" · ")}</p>
            )}

            <h2 className="mt-6 !font-sans text-[0.6875rem] !font-semibold tracking-[0.2em] text-mute uppercase">{t.details}</h2>
            <p className="mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink/90">{c.details}</p>

            {c._count.interests > 0 && <p className="mt-5 text-[0.8125rem] text-mute">{t.interested(c._count.interests)}</p>}
          </div>
          {!viewer.isAdmin || viewer.plan === "PRO" ? (
            <div className="border-t border-line p-5">
              <CollabInterest collabId={c.id} interested={c.interests.length > 0} open={open} />
            </div>
          ) : (
            <div className="border-t border-line p-5">
              <Link href={`/admin/brand-collabs/${c.id}`} className="btn w-full !rounded-full">
                {t.interested(c._count.interests)}
              </Link>
            </div>
          )}
        </article>
      </div>
    </main>
  );
}
