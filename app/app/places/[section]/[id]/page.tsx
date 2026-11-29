import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SignInButton } from "@/components/AuthButtons";
import { GoogleAttribution, PickBadge, PlacesNotice, Stars } from "@/components/places";
import { sectionByKey } from "@/config/places";
import { copy } from "@/content/copy";
import { getViewer } from "@/lib/access";
import { PlacesError } from "@/lib/places/google-api";
import { type PublicDetail, resolveCity } from "@/lib/places/logic";
import { placeDetail } from "@/lib/places/service";

export const metadata = { title: "Place" };

const reviewDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" }) : null;

/** One place: contact details, hours, and Google's rating and latest reviews, with attribution. */
export default async function PlacePage({ params, searchParams }: PageProps<"/app/places/[section]/[id]">) {
  const { section: key, id: rawId } = await params;
  const section = sectionByKey(key);
  if (!section) notFound();
  const id = decodeURIComponent(rawId);
  const sp = await searchParams;
  const t = copy.places;
  const viewer = await getViewer();
  const { city, canPick } = resolveCity(viewer?.user.city, sp.city);
  const back = `/app/places/${section.key}${canPick && city ? `?city=${city}` : ""}`;

  if (!viewer || viewer.suspended) {
    return (
      <main>
        <AppHeader label={section.name} title={t.signIn.heading} />
        <div className="mx-auto max-w-xl px-5 pt-8 pb-12">
          <p className="text-mute">{t.signIn.body}</p>
          <SignInButton label={t.signIn.cta} callbackUrl={`/app/places/${section.key}/${encodeURIComponent(id)}`} className="btn mt-5" />
        </div>
      </main>
    );
  }

  let place: PublicDetail | null = null;
  let failed = false;
  try {
    place = await placeDetail(id, section, city);
  } catch (err) {
    failed = true;
    console.error(`[places] detail ${id}:`, err instanceof PlacesError ? `${err.reason}: ${err.message}` : err);
  }
  // Hidden by an admin, or not a place Google knows.
  if (!failed && !place) notFound();

  const backLink = (
    <Link href={back} className="text-[0.75rem] font-semibold tracking-[0.18em] text-tika uppercase">
      ← {section.name}
    </Link>
  );

  if (!place) {
    return (
      <main>
        <AppHeader label={section.name} title={section.name} />
        <div className="mx-auto max-w-xl px-5 pt-6 pb-12">
          {backLink}
          <div className="mt-6">
            <PlacesNotice heading={t.error.heading} body={t.error.body} action={{ href: `/app/places/${section.key}/${encodeURIComponent(id)}${canPick && city ? `?city=${city}` : ""}`, label: t.error.retry }} />
          </div>
        </div>
      </main>
    );
  }

  const d = t.detail;
  return (
    <main>
      <AppHeader label={section.name} title={place.name}>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {place.authorityPick && <PickBadge label={t.pick} />}
          {place.type && <span className="text-sm text-mute">{place.type}</span>}
        </div>
        {/* The place name comes from Google too. */}
        <GoogleAttribution className="mt-2" />
      </AppHeader>

      <div className="mx-auto max-w-xl px-5 pt-6 pb-12">
        {backLink}

        {place.authorityNote && (
          <section aria-labelledby="note-h" className="mt-6 border-l-2 border-tika pl-4">
            <h2 id="note-h" className="text-[0.625rem] font-semibold tracking-[0.24em] text-tika uppercase">
              {d.authorityNote}
            </h2>
            <p className="mt-1 font-serif text-[1.125rem] italic">{place.authorityNote}</p>
          </section>
        )}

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
          {place.website && (
            <>
              <dt className="text-sm text-mute">{d.website}</dt>
              <dd className="break-all">
                <a href={place.website} target="_blank" rel="noopener noreferrer" className="link">
                  {place.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                </a>
              </dd>
            </>
          )}
          {(place.hours.length > 0 || place.openNow !== null) && (
            <>
              <dt className="text-sm text-mute">{d.hours}</dt>
              <dd>
                {place.openNow !== null && <p className={place.openNow ? "text-tika" : "text-mute"}>{place.openNow ? d.openNow : d.closedNow}</p>}
                {place.hours.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-[0.875rem]">
                    {place.hours.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                )}
              </dd>
            </>
          )}
        </dl>
        <GoogleAttribution className="mt-2" />

        <section aria-labelledby="reviews-h" className="mt-10 border border-line bg-paper/70 p-5">
          <h2 id="reviews-h" className="text-[0.6875rem] font-semibold tracking-[0.28em] uppercase">
            {d.ratings}
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            {place.rating !== null ? (
              <>
                <Stars rating={place.rating} className="text-[1.125rem]" />
                <span className="text-mute">{t.reviews(place.reviewCount)}</span>
              </>
            ) : (
              <span className="text-mute">{t.noRating}</span>
            )}
          </div>
          <GoogleAttribution mapsUri={place.mapsUri} className="mt-2" />

          {place.reviews.length === 0 ? (
            <p className="mt-5 text-mute">{d.noReviews}</p>
          ) : (
            <ul className="mt-5 divide-y divide-line border-t border-line">
              {place.reviews.map((r, i) => (
                <li key={`${r.publishTime}-${i}`} className="py-4">
                  <div className="flex items-center gap-3">
                    {r.authorPhotoUri && (
                      // Google-hosted author photo, shown as Google requires for review attribution.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.authorPhotoUri} alt="" className="h-8 w-8 rounded-full object-cover" referrerPolicy="no-referrer" />
                    )}
                    <div className="min-w-0">
                      {r.authorUri ? (
                        <a href={r.authorUri} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">
                          {r.authorName}
                        </a>
                      ) : (
                        <span className="font-semibold">{r.authorName}</span>
                      )}
                      <p className="text-[0.8125rem] text-mute">
                        {r.rating !== null && <Stars rating={r.rating} className="mr-2 text-[0.8125rem]" />}
                        <time dateTime={r.publishTime ?? undefined}>{reviewDate(r.publishTime) ?? r.relativeTime}</time>
                      </p>
                    </div>
                  </div>
                  {r.text && <p className="mt-2 whitespace-pre-line text-[0.9375rem]">{r.text}</p>}
                  <GoogleAttribution mapsUri={r.reviewUri} className="mt-2" />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
