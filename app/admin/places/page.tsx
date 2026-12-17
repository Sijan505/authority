import Link from "next/link";
import { placeText } from "@/content/place-submissions";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { placePhotoUrl, sectionOfDb } from "@/lib/places/submissions";
import { PlaceReview } from "./forms";

export const metadata = { title: "Places" };

const t = placeText.admin;
const TABS = ["pending", "published", "rejected"] as const;
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kathmandu" });

/** Members' places: pending ones first (oldest at the top), with photos, highlights and the why. */
export default async function AdminPlaces({ searchParams }: PageProps<"/admin/places">) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.find((x) => x === sp.tab) ?? "pending";

  const [places, counts] = await Promise.all([
    db.place.findMany({
      where: { status: tab, deletedAt: null, addedById: { not: null } },
      orderBy: { createdAt: tab === "pending" ? "asc" : "desc" },
      take: 100,
      select: {
        id: true,
        osmId: true,
        name: true,
        section: true,
        category: true,
        typeLabel: true,
        address: true,
        highlights: true,
        description: true,
        phone: true,
        openingHours: true,
        addedByName: true,
        rejectReason: true,
        createdAt: true,
        addedBy: { select: { id: true, name: true } },
        photos: { orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true } },
      },
    }),
    db.place.groupBy({ by: ["status"], where: { deletedAt: null, addedById: { not: null } }, _count: true }),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;

  return (
    <>
      <h1 className="text-3xl font-medium text-brown">{t.heading}</h1>
      <p className="mt-1 max-w-3xl text-mute">{t.intro}</p>

      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Filter">
        {TABS.map((s) => (
          <Link key={s} href={s === "pending" ? "/admin/places" : `/admin/places?tab=${s}`} className={`btn btn-sm ${tab === s ? "" : "btn-alt"}`} aria-current={tab === s ? "page" : undefined}>
            {t.tabs[s]}
            {count(s) ? ` (${count(s)})` : ""}
          </Link>
        ))}
      </nav>

      {places.length === 0 ? (
        <p className="card mt-6 text-center text-mute">{t.empty[tab]}</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {places.map((p) => {
            const section = sectionOfDb(p.section);
            return (
              <li key={p.id} className="card">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xl font-medium text-ink">
                    {p.name} <span className="text-base font-normal text-mute">· {section.name} · {p.typeLabel}</span>
                  </h2>
                  <span className="text-sm text-mute">{when.format(p.createdAt)}</span>
                </div>
                <p className="mt-0.5 text-sm text-mute">
                  {p.address} · {t.addedBy}{" "}
                  {p.addedBy ? (
                    <Link href={`/admin/members/${p.addedBy.id}`} className="hover:underline">
                      {p.addedByName ?? p.addedBy.name}
                    </Link>
                  ) : (
                    p.addedByName
                  )}
                  {p.phone && <> · {p.phone}</>}
                  {p.openingHours && <> · {p.openingHours}</>}
                </p>

                {p.photos.length > 0 && (
                  <ul className="mt-3 flex gap-2 overflow-x-auto">
                    {p.photos.map((ph) => (
                      <li key={ph.id} className="shrink-0">
                        <a href={placePhotoUrl(ph.id)} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={placePhotoUrl(ph.id)} alt="" loading="lazy" className="h-28 w-28 rounded-lg object-cover" />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}

                {p.highlights.length > 0 && (
                  <p className="mt-3 flex flex-wrap gap-1.5">
                    <span className="sr-only">{t.highlights}:</span>
                    {p.highlights.map((h) => (
                      <span key={h} className="rounded-full bg-gold-pale px-2.5 py-0.5 text-xs text-brown">
                        {h}
                      </span>
                    ))}
                  </p>
                )}
                {p.description && (
                  <blockquote className="mt-3 border-l-2 border-gold pl-3 text-ink">
                    <span className="block text-xs text-mute">{t.why}</span>
                    {p.description}
                  </blockquote>
                )}
                {tab === "rejected" && p.rejectReason && <p className="mt-2 text-sm text-error">Reason: {p.rejectReason}</p>}

                <PlaceReview
                  status={tab}
                  categories={section.categories.map(({ key, label }) => ({ key, label }))}
                  place={{ id: p.id, name: p.name, category: p.category, area: p.address ?? "", highlights: p.highlights, why: p.description ?? "", phone: p.phone, hours: p.openingHours }}
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
