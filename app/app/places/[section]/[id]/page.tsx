import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SignInButton } from "@/components/AuthButtons";
import { OsmAttribution, PickBadge } from "@/components/places";
import { sectionByKey } from "@/config/places";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { resolveCity } from "@/lib/places/logic";
import { isPlaceId } from "@/lib/places/osm";
import { placeDetail } from "@/lib/places/service";

export const metadata = { title: "Place" };

/** One place: address, phone, opening hours and website, from OpenStreetMap. */
export default async function PlacePage({ params, searchParams }: PageProps<"/app/places/[section]/[id]">) {
  const { section: key, id } = await params;
  const section = sectionByKey(key);
  if (!section || !isPlaceId(id)) notFound();
  const sp = await searchParams;
  const t = copy.places;
  const viewer = await requireAppAccess();

  if (!viewer || viewer.suspended) {
    return (
      <main>
        <AppHeader label={section.name} title={t.signIn.heading} />
        <div className="mx-auto max-w-xl px-5 pt-8 pb-12">
          <p className="text-mute">{t.signIn.body}</p>
          <SignInButton label={t.signIn.cta} callbackUrl={`/app/places/${section.key}/${id}`} className="btn mt-5" />
        </div>
      </main>
    );
  }

  const { city, canPick } = resolveCity(viewer.user.city, sp.city);
  // Hidden by an admin, or not listed in this section.
  const place = await placeDetail(id, section, city);
  if (!place) notFound();

  const back = `/app/places/${section.key}${canPick && city ? `?city=${city}` : ""}`;
  const d = t.detail;
  const hasDetails = place.address || place.phone || place.website || place.openingHours;

  return (
    <main>
      <AppHeader label={section.name} title={place.name}>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {place.authorityPick && <PickBadge label={t.pick} />}
          {place.type && <span className="text-sm text-mute">{place.type}</span>}
        </div>
      </AppHeader>

      <div className="mx-auto max-w-xl px-5 pt-6 pb-12">
        <Link href={back} className="text-[0.75rem] font-semibold tracking-[0.18em] text-tika uppercase">
          ← {section.name}
        </Link>

        {place.authorityNote && (
          <section aria-labelledby="note-h" className="mt-6 border-l-2 border-tika pl-4">
            <h2 id="note-h" className="text-[0.625rem] font-semibold tracking-[0.24em] text-tika uppercase">
              {d.authorityNote}
            </h2>
            <p className="mt-1 font-serif text-[1.125rem] italic">{place.authorityNote}</p>
          </section>
        )}

        {hasDetails ? (
          <dl className="mt-6 grid grid-cols-[7.5rem_1fr] gap-y-3 border-y border-line py-5">
            {place.address && (
              <>
                <dt className="text-sm text-mute">{d.address}</dt>
                <dd>{place.address}</dd>
              </>
            )}
            {place.phone && (
              <>
                <dt className="text-sm text-mute">{d.phone}</dt>
                <dd>
                  <a href={`tel:${place.phone.replace(/[^\d+]/g, "")}`} className="link">
                    {place.phone}
                  </a>
                </dd>
              </>
            )}
            {place.openingHours && (
              <>
                <dt className="text-sm text-mute">{d.hours}</dt>
                <dd className="text-[0.9375rem]">{place.openingHours}</dd>
              </>
            )}
            {place.website && (
              <>
                <dt className="text-sm text-mute">{d.website}</dt>
                <dd className="break-all">
                  <a href={place.website} target="_blank" rel="noopener noreferrer nofollow" className="link">
                    {place.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                  </a>
                </dd>
              </>
            )}
          </dl>
        ) : (
          <p className="mt-6 border-y border-line py-5 text-mute">{d.noDetails}</p>
        )}
        {/* Places Authority listed itself have no OpenStreetMap credit or link. */}
        {place.osmUrl && <OsmAttribution osmUrl={place.osmUrl} className="mt-3" />}
      </div>
    </main>
  );
}
