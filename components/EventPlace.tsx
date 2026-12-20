import Link from "next/link";
import { copy } from "@/content/copy";
import { mapsUrl } from "@/lib/places/logic";

export type EventPlaceInfo = {
  osmId: string;
  section: string;
  name: string;
  city: string;
  typeLabel: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  openingHours: string | null;
  lat: number | null;
  lng: number | null;
  authorityNote: string | null;
  description: string | null;
  highlights: string[];
  hasPage: boolean;
  photo: string | null;
};

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-tika" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const PIN = "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z";
const CLOCK = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2";
const PHONE = "M6.6 3.5h2.6l1.4 4-2 1.3a11 11 0 0 0 5.6 5.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A16 16 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z";
const GLOBE = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.6 5.7 3.6 9s-1.1 6.3-3.6 9c-2.5-2.7-3.6-5.7-3.6-9S9.5 5.7 12 3z";

/**
 * "The place" on an event page: where it's held. For one of our places, its photo, kind,
 * address, opening hours, phone, website, our note and highlights, with directions and a link
 * to its page; otherwise the venue and city with directions.
 */
export function EventPlace({ venue, city, place }: { venue: string; city: string; place: EventPlaceInfo | null }) {
  const t = copy.events.place;
  const name = place?.name ?? venue;
  const where = place ? [place.address, place.city].filter(Boolean).join(", ") : city;
  const maps =
    (place && mapsUrl({ name: place.name, address: place.address, city: place.city, lat: place.lat, lng: place.lng })) ??
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, place?.city ?? city, "Nepal"].filter(Boolean).join(", "))}`;
  const site = place?.website?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const note = place?.authorityNote || place?.description;

  return (
    <section aria-labelledby="ev-place-h" className="et-ticket overflow-hidden">
      {place?.photo && (
        // A place photo from our own store, at its natural size.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={place.photo} alt="" className="aspect-[16/9] w-full object-cover" />
      )}
      <div className="p-[1.125rem]">
        <p className="ed-kicker">{t.kicker}</p>
        <h2 id="ev-place-h" className="mt-1 font-serif text-[1.5rem] leading-tight">
          {name}
        </h2>
        {place?.typeLabel && <p className="mt-0.5 text-[0.8125rem] text-mute">{place.typeLabel}</p>}

        {place && place.highlights.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {place.highlights.map((h) => (
              <li key={h} className="rounded-full bg-gold-pale px-2.5 py-0.5 text-[0.75rem] font-medium">
                {h}
              </li>
            ))}
          </ul>
        )}

        <dl className="mt-4 space-y-2.5 text-[0.875rem]">
          {where && (
            <div className="flex gap-2.5">
              <Icon d={PIN} />
              <dt className="sr-only">{t.address}</dt>
              <dd>{where}</dd>
            </div>
          )}
          {place?.openingHours && (
            <div className="flex gap-2.5">
              <Icon d={CLOCK} />
              <dt className="sr-only">{t.hours}</dt>
              <dd className="min-w-0 break-words">{place.openingHours}</dd>
            </div>
          )}
          {place?.phone && (
            <div className="flex gap-2.5">
              <Icon d={PHONE} />
              <dt className="sr-only">{t.phone}</dt>
              <dd>
                <a href={`tel:${place.phone.replace(/[^\d+]/g, "")}`} className="link">
                  {place.phone}
                </a>
              </dd>
            </div>
          )}
          {place?.website && site && (
            <div className="flex gap-2.5">
              <Icon d={GLOBE} />
              <dt className="sr-only">{t.website}</dt>
              <dd className="min-w-0 truncate">
                <a href={place.website} target="_blank" rel="noopener noreferrer" className="link">
                  {site}
                </a>
              </dd>
            </div>
          )}
        </dl>

        {note && (
          <blockquote className="mt-4 border-l-2 border-tika pl-3 text-[0.875rem] leading-relaxed whitespace-pre-line text-ink/85">
            {note}
            {place?.authorityNote && <span className="mt-1 block text-[0.75rem] text-mute not-italic">{t.noteBy}</span>}
          </blockquote>
        )}

        <div className="et-actions mt-4">
          <a href={maps} target="_blank" rel="noopener noreferrer" className="et-a1">
            {t.directions} ↗
          </a>
          {place?.hasPage && (
            <Link href={`/app/places/${place.section.toLowerCase()}/${place.osmId}?city=${encodeURIComponent(place.city)}`} className="et-a2">
              {t.seePlace}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
