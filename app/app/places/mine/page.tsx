import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { placeText } from "@/content/place-submissions";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { placePhotoUrl, sectionOfDb } from "@/lib/places/submissions";

export const metadata = { title: "Your places" };

const t = placeText;
const STYLE: Record<string, string> = {
  pending: "bg-[#b07a14]/15 text-[#7a5410] dark:text-[#e2b65a]",
  published: "bg-[#2e9e5b]/15 text-[#1f6e3f] dark:text-[#7fd6a2]",
  rejected: "bg-error/10 text-error",
};
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });

/** The places a member added, newest first, each with its status (and an admin's reason). */
export default async function MyPlaces({ searchParams }: PageProps<"/app/places/mine">) {
  const viewer = await requireAppAccess();
  const added = (await searchParams).added === "1";
  const places = await db.place.findMany({
    where: { addedById: viewer.user.id, deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      osmId: true,
      name: true,
      section: true,
      address: true,
      status: true,
      rejectReason: true,
      createdAt: true,
      photos: { orderBy: [{ position: "asc" }, { createdAt: "asc" }], take: 1, select: { id: true } },
    },
  });

  return (
    <main>
      <AppHeader label={t.mine.heading} title={t.mine.heading} />
      <div className="mx-auto max-w-xl px-5 pt-5 pb-12">
        {added && (
          <p role="status" className="mb-4 rounded-2xl bg-[#b07a14]/10 p-4 text-[0.9375rem]">
            {t.form.submitted}
          </p>
        )}
        <p className="text-mute">{t.mine.intro}</p>
        {places.length === 0 ? (
          <p className="ed-card mt-5 p-6 text-center text-mute">{t.mine.empty}</p>
        ) : (
          <ul className="mt-5 space-y-3">
            {places.map((p) => {
              const section = sectionOfDb(p.section);
              return (
                <li key={p.id}>
                  <Link href={`/app/places/${section.key}/${p.osmId}`} className="ed-card ed-lift flex gap-3.5 p-3">
                    <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-gold-pale">
                      {p.photos[0] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={placePhotoUrl(p.photos[0].id)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[0.75rem] font-medium ${STYLE[p.status] ?? ""}`}>{t.status[p.status] ?? p.status}</span>
                      <span className="mt-1 block truncate font-serif text-[1.1875rem] leading-snug">{p.name}</span>
                      <span className="block truncate text-[0.8125rem] text-mute">
                        {section.name} · {p.address} · {t.mine.added} {when.format(p.createdAt)}
                      </span>
                      {p.status === "rejected" && p.rejectReason && (
                        <span className="mt-1.5 block text-[0.8125rem]">
                          <span className="font-medium">{t.mine.reason}:</span> {p.rejectReason}
                        </span>
                      )}
                    </span>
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
