import Link from "next/link";
import { notFound } from "next/navigation";
import { CollabInterest } from "@/components/CollabInterest";
import { MembersLocked } from "@/components/MembersLocked";
import { collabText as t } from "@/content/brand-collabs";
import { requireAppAccess } from "@/lib/access";
import { COLLAB_CATEGORIES, COLLAB_SECTIONS, formatDeadline, isCollabCategory, isCollabOpen, parseFacts, sectionOf } from "@/lib/brand-collabs";
import { visibleCollabWhere } from "@/lib/brand-collab-access";
import { db } from "@/lib/db";

export const metadata = { title: "Brand collab" };

const DAY = 86_400_000;
const short = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kathmandu" });

function Back({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex min-h-10 items-center gap-1 text-[0.875rem] font-semibold">
      <span aria-hidden="true">‹</span> {label}
    </Link>
  );
}

/** One brand collab in its section's colours: cover, offer, facts, details and "I'm interested". */
export default async function BrandCollabPage({ params }: PageProps<"/app/brand-collabs/[id]">) {
  const viewer = await requireAppAccess();
  const { id } = await params;
  if (viewer.plan !== "PRO" && !viewer.isAdmin) {
    return (
      <main className="mx-auto max-w-xl px-[18px] pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <Back href="/app/brand-collabs" label={t.back} />
        <MembersLocked signedIn admin={false} callbackUrl={`/app/brand-collabs/${id}`} />
      </main>
    );
  }

  const c = await db.brandCollab.findFirst({
    where: { id, ...visibleCollabWhere(viewer) },
    include: { _count: { select: { interests: true } }, interests: { where: { userId: viewer.user.id }, select: { id: true } } },
  });
  if (!c) notFound();
  const now = new Date();
  const open = isCollabOpen(c, now);
  const key = sectionOf(c.section);
  const sec = COLLAB_SECTIONS[key];
  const type = isCollabCategory(c.category) ? COLLAB_CATEGORIES[c.category].short : c.category;
  const facts = parseFacts(c.facts);
  const status =
    c.status === "draft" ? "Draft" : !open ? t.closed : c.deadline && c.deadline.getTime() - now.getTime() < 14 * DAY ? `Closes ${short(c.deadline)}` : "Open";

  return (
    <main className="pb-12">
      <div className="mx-auto max-w-xl space-y-4 px-[18px] pt-[calc(env(safe-area-inset-top)+0.5rem)]">
        <div className="flex items-center justify-between">
          <Back href={`/app/brand-collabs?s=${key}`} label={sec.name} />
          <span className={`rounded-full px-2.5 py-1 text-[0.65625rem] font-bold tracking-[0.12em] uppercase ${sec.soft}`}>{status}</span>
        </div>

        {/* Cover: the photo, or the section's colours. */}
        <div className={`relative h-[190px] overflow-hidden rounded-[22px] text-white ${c.photoPath ? "bg-ink" : sec.cover}`}>
          {c.photoPath && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/brand-collab-photo/${c.id}?v=${c.updatedAt.getTime()}`} alt="" className="absolute inset-0 h-full w-full object-cover" />
          )}
          <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0)_40%,rgba(20,10,5,0.7))]" />
          <span className="absolute top-3.5 left-3.5 z-10 rounded-full bg-[#fcfbf0]/95 px-2.5 py-1 text-[0.65625rem] font-bold tracking-[0.12em] text-[#2e1209] uppercase">
            {[type, c.city].filter(Boolean).join(" · ")}
          </span>
          <div className="absolute right-4 bottom-3.5 left-4 z-10">
            <h1 className="!font-serif text-[1.6875rem] leading-[1.05] !font-normal text-white">{c.brand}</h1>
            {c.subtitle && <p className="mt-1.5 text-[0.78125rem] text-white/90">{c.subtitle}</p>}
          </div>
        </div>

        {/* The offer, in the section's colour. */}
        <div className={`flex items-center justify-between gap-3 rounded-[18px] p-4 ${sec.solid}`}>
          <b className={`font-serif leading-none font-normal ${c.offer ? "text-[1.875rem]" : "text-[1.25rem] leading-tight"}`}>{c.offer || c.title}</b>
          {(c.offerNote || (c.offer && c.title)) && <span className="max-w-[55%] text-right text-[0.78125rem] leading-snug text-white/95">{c.offerNote || c.title}</span>}
        </div>

        <dl className="overflow-hidden rounded-[18px] bg-paper shadow-[inset_0_0_0_1px_var(--color-line)]">
          {c.offer && c.offerNote && (
            <div className="flex justify-between gap-3 border-b border-line px-3.5 py-3 text-[0.8125rem]">
              <dt className="text-mute">Collab</dt>
              <dd className="text-right font-semibold">{c.title}</dd>
            </div>
          )}
          {facts.map((f) => (
            <div key={f.label} className="flex justify-between gap-3 border-b border-line px-3.5 py-3 text-[0.8125rem]">
              <dt className="text-mute">{f.label}</dt>
              <dd className="text-right font-semibold">{f.value}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-b border-line px-3.5 py-3 text-[0.8125rem]">
            <dt className="text-mute">Apply by</dt>
            <dd className="text-right font-semibold">{c.deadline ? formatDeadline(c.deadline) : "Open"}</dd>
          </div>
          <div className="flex justify-between gap-3 px-3.5 py-3 text-[0.8125rem]">
            <dt className="text-mute">Interested</dt>
            <dd className="text-right font-semibold tabular-nums">{c._count.interests}</dd>
          </div>
        </dl>

        <div>
          <h2 className="!font-sans text-[0.6875rem] !font-bold tracking-[0.14em] text-ink/85 uppercase">{t.details}</h2>
          <p className="mt-2 border-l-2 border-tika pl-3 text-[0.9375rem] leading-relaxed whitespace-pre-line text-ink/90">{c.details}</p>
        </div>

        <div className="rounded-[18px] bg-paper p-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
          {viewer.isAdmin ? (
            <Link href={`/admin/brand-collabs/${c.id}`} className="flex h-[50px] items-center justify-center rounded-2xl bg-ink text-[0.9375rem] font-bold text-ivory">
              {t.interested(c._count.interests)} · Manage
            </Link>
          ) : (
            <CollabInterest collabId={c.id} interested={c.interests.length > 0} open={open} />
          )}
        </div>
      </div>
    </main>
  );
}
