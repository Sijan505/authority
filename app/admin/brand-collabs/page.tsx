import Link from "next/link";
import { collabText } from "@/content/brand-collabs";
import { requireAdmin } from "@/lib/access";
import { COLLAB_CATEGORIES, formatDeadline, isCollabCategory, isCollabOpen } from "@/lib/brand-collabs";
import { db } from "@/lib/db";

export const metadata = { title: "Brand collabs" };

const t = collabText.admin;
type View = "open" | "closed";

/** Brand collabs posted for members, with how many are interested. */
export default async function AdminBrandCollabs({ searchParams }: PageProps<"/admin/brand-collabs">) {
  await requireAdmin();
  const sp = await searchParams;
  const show: View = sp.show === "closed" ? "closed" : "open";
  const now = new Date();

  const all = await db.brandCollab.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { interests: true } } } });
  const groups: Record<View, typeof all> = {
    open: all.filter((c) => isCollabOpen(c, now)),
    closed: all.filter((c) => !isCollabOpen(c, now)),
  };
  const list = groups[show];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <h1>{t.heading}</h1>
        <Link href="/admin/brand-collabs/new" className="btn btn-sm inline-flex gap-2">
          <svg aria-hidden viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M10 4v12M4 10h12" />
          </svg>
          {t.new}
        </Link>
      </div>

      <ul className="mt-6 grid grid-cols-2 gap-3 sm:max-w-md">
        {(["open", "closed"] as const).map((v) => (
          <li key={v}>
            <Link href={`/admin/brand-collabs${v === "open" ? "" : "?show=closed"}`} className={`card adm-tile ${show === v ? "adm-tile-on" : ""}`} aria-current={show === v ? "page" : undefined}>
              <span className="pay-eyebrow">{t.views[v]}</span>
              <span className="mt-2 block text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums text-ink">{groups[v].length}</span>
            </Link>
          </li>
        ))}
      </ul>

      {list.length === 0 ? (
        <p className="card mt-6 text-center text-mute">{t.empty}</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/brand-collabs/${c.id}`} className="card flex items-center gap-4 hover:bg-gold-pale/30">
                {c.photoPath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/brand-collab-photo/${c.id}?v=${c.updatedAt.getTime()}`} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-gold-pale/50 font-serif text-xl text-brown">{c.brand.charAt(0)}</span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 text-xs text-mute">
                    <span className="rounded-full bg-gold-pale/60 px-2 py-0.5 text-brown">{isCollabCategory(c.category) ? COLLAB_CATEGORIES[c.category].short : c.category}</span>
                    {c.status === "closed" && <span className="pay-status adm-badge-mute">{collabText.closed}</span>}
                    {c.deadline && <span>{collabText.deadline(formatDeadline(c.deadline))}</span>}
                  </span>
                  <span className="mt-1 block truncate text-[1.0625rem] font-medium text-ink">
                    {c.brand} · {c.title}
                  </span>
                  {c.city && <span className="block truncate text-sm text-mute">{c.city}</span>}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[1.25rem] font-semibold tabular-nums text-ink">{c._count.interests}</span>
                  <span className="block text-xs text-mute">interested</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
