import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SignInButton } from "@/components/AuthButtons";
import { Avatar } from "@/components/Avatar";
import {
  AddPlacePhotos,
  PlaceGallery,
  RemoveMemberPlace,
  RemovePlacePhoto,
} from "@/components/MemberPlaces";
import { OsmAttribution, PickBadge, sectionLook } from "@/components/places";
import { Reviews } from "@/components/Reviews";
import { RatingSummary } from "@/components/Stars";
import { sectionByKey } from "@/config/places";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { placeText } from "@/content/place-submissions";
import { isPlaceId } from "@/lib/places/osm";
import { placeDetail } from "@/lib/places/service";
import { loadReviews } from "@/lib/reviews";

export const metadata = { title: "Place" };

/** One place: photos, who picked it and why, address, phone, opening hours and website. */
export default async function PlacePage({
  params,
}: PageProps<"/app/places/[section]/[id]">) {
  const { section: key, id } = await params;
  const section = sectionByKey(key);
  if (!section || !isPlaceId(id)) notFound();
  const t = copy.places;
  const viewer = await requireAppAccess();

  if (!viewer || viewer.suspended) {
    return (
      <main>
        <AppHeader label={section.name} title={t.signIn.heading} />
        <div className="mx-auto max-w-xl px-5 pt-8 pb-12">
          <p className="text-mute">{t.signIn.body}</p>
          <SignInButton
            label={t.signIn.cta}
            callbackUrl={`/app/places/${section.key}/${id}`}
            className="btn mt-5 w-full !rounded-full"
          />
        </div>
      </main>
    );
  }

  // Pending or rejected: only its author and admins. Removed or hidden: nobody.
  const place = await placeDetail(id, section, viewer);
  if (!place) notFound();

  const back = `/app/places/${section.key}`;
  const d = t.detail;
  const look = sectionLook(section.key);
  const site = place.website
    ?.replace(/^https?:\/\/(www\.)?/, "")
    .replace(/\/$/, "");
  const tel = place.phone ? `tel:${place.phone.replace(/[^\d+]/g, "")}` : null;

  const actions = [
    tel && {
      href: tel,
      label: d.call,
      external: false,
      d: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
    },
    place.website && {
      href: place.website,
      label: d.website,
      external: true,
      d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3z",
    },
    // Opens the place in Google Maps (the app on a phone). OpenStreetMap stays linked in its credit.
    place.mapsUrl && {
      href: place.mapsUrl,
      label: d.map,
      external: true,
      d: "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
    },
  ].filter(Boolean) as {
    href: string;
    label: string;
    external: boolean;
    d: string;
  }[];

  const rows = [
    place.address && {
      label: d.address,
      value: place.address,
      // Tapping the address opens it in maps.
      ...(place.mapsUrl ? { href: place.mapsUrl, external: true } : {}),
      d: "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
    },
    place.phone && {
      label: d.phone,
      value: place.phone,
      href: tel!,
      d: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
    },
    place.openingHours && {
      label: d.hours,
      value: place.openingHours,
      d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
    },
    place.website && {
      label: d.website,
      value: site!,
      href: place.website,
      external: true,
      d: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
    },
  ].filter(Boolean) as {
    label: string;
    value: string;
    href?: string;
    external?: boolean;
    d: string;
  }[];

  const m = t.member;
  const me = viewer.user.id;
  const reviews = await loadReviews("place", place.rowId, me);
  const canRemovePlace =
    place.memberPick && (place.addedById === me || viewer.isAdmin);

  const Icon = ({
    d: path,
    className = "h-5 w-5",
  }: {
    d: string;
    className?: string;
  }) => (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );

  return (
    <main>
      <AppHeader label={section.name} />
      <div className="mx-auto max-w-xl px-5 pt-5 pb-12">
        <Link
          href={back}
          className="inline-flex items-center gap-1 text-[0.875rem] text-mute hover:text-ink"
        >
          <span aria-hidden="true">‹</span> {section.name}
        </Link>

        {/* Members' photos, or the place's banner in its section's colours. */}
        {place.photos.length > 0 ? (
          <div className="relative mt-3">
            <PlaceGallery photos={place.photos} name={place.name} />
            <span className="absolute top-3 left-3">
              {place.authorityPick ? (
                <PickBadge label={t.pick} />
              ) : (
                <MemberBadge label={m.pick} solid />
              )}
            </span>
          </div>
        ) : (
          <div
            className="world-card relative mt-3 grid aspect-[16/10] place-items-center overflow-hidden rounded-2xl"
            style={look.style}
          >
            <span
              className="font-serif text-[7rem] leading-none italic opacity-60"
              aria-hidden="true"
            >
              {place.name.charAt(0)}
            </span>
            <span className="absolute top-3 left-3">
              {place.authorityPick ? (
                <PickBadge label={t.pick} />
              ) : (
                <MemberBadge label={m.pick} solid />
              )}
            </span>
            {look.deva && (
              <span
                lang="ne"
                className="font-deva absolute right-4 bottom-3 text-[1.5rem] opacity-70"
                aria-hidden="true"
              >
                {look.deva}
              </span>
            )}
          </div>
        )}

        <h1 className="mt-5 font-serif text-[2rem] leading-tight">
          {place.name}
        </h1>
        {place.type && <p className="mt-0.5 text-mute">{place.type}</p>}
        {/* Only the member who added it (and admins) ever see a place that isn't published yet. */}
        {place.status !== "published" && (
          <p role="status" className={`mt-3 rounded-xl px-3.5 py-2.5 text-[0.875rem] ${place.status === "rejected" ? "bg-error/10 text-error" : "bg-[#b07a14]/10 text-[#7a5410] dark:text-[#e2b65a]"}`}>
            <span className="font-medium">{placeText.status[place.status] ?? place.status}</span>
            {place.status === "pending" ? " · Waiting for the Authority team to approve it." : place.rejectReason ? ` · ${place.rejectReason}` : ""}
          </p>
        )}
        {place.highlights.length > 0 && (
          <p className="mt-3 flex flex-wrap gap-1.5">
            {place.highlights.map((h) => (
              <span key={h} className="rounded-full bg-[#b07a14]/10 px-2.5 py-0.5 text-[0.75rem] text-[#7a5410] dark:text-[#e2b65a]">
                {h}
              </span>
            ))}
          </p>
        )}
        <RatingSummary average={reviews.average} count={reviews.count} className="mt-2" />
        {place.memberPick && place.adder && (
          <Link
            href={`/app/members/${place.adder.id}`}
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-line bg-paper py-1 pr-3.5 pl-1 text-[0.8125rem] hover:border-tika"
          >
            <Avatar
              name={place.adder.name}
              image={place.adder.image}
              size={26}
            />
            <span className="text-mute">
              {place.addedById === me ? m.yours : m.by}
            </span>
            {place.addedById !== me && (
              <span className="font-medium">{place.addedByName ?? place.adder.name}</span>
            )}
          </Link>
        )}

        {actions.length > 0 && (
          <div
            className={`mt-5 grid gap-2 ${actions.length === 3 ? "grid-cols-3" : actions.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}
          >
            {actions.map((x, i) => (
              <a
                key={x.label}
                href={x.href}
                {...(x.external
                  ? { target: "_blank", rel: "noopener noreferrer nofollow" }
                  : {})}
                className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[0.8125rem] font-medium transition-colors ${i === 0 ? "bg-tika text-paper hover:opacity-90" : "bg-gold-pale text-ink hover:bg-line"}`}
              >
                <Icon d={x.d} className="h-[18px] w-[18px]" />
                {x.label}
              </a>
            ))}
          </div>
        )}

        {place.authorityNote && (
          <section
            aria-labelledby="note-h"
            className="ed-card ed-stat-feature mt-5 p-5"
          >
            <h2 id="note-h" className="ed-kicker text-tika">
              {d.authorityNote}
            </h2>
            <p className="relative mt-2 pl-6 font-serif text-[1.125rem] leading-snug italic">
              <span className="ed-quote" aria-hidden="true">
                “
              </span>
              {place.authorityNote}
            </p>
          </section>
        )}

        {place.memberPick && place.description && (
          <section
            aria-labelledby="why-h"
            className="ed-card ed-stat-feature mt-5 p-5"
          >
            <h2 id="why-h" className="ed-kicker text-tika">
              {placeText.admin.why}
            </h2>
            <p className="relative mt-2 pl-6 font-serif text-[1.125rem] leading-snug whitespace-pre-line italic">
              <span className="ed-quote" aria-hidden="true">
                “
              </span>
              {place.description}
            </p>
          </section>
        )}

        {rows.length ? (
          <dl className="ed-card mt-5 divide-y divide-line">
            {rows.map((r) => (
              <div key={r.label} className="flex gap-3.5 px-4 py-3.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold-pale text-tika">
                  <Icon d={r.d} className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0">
                  <dt className="text-[0.75rem] text-mute">{r.label}</dt>
                  <dd className="mt-0.5 text-[0.9375rem] break-words">
                    {r.href ? (
                      <a
                        href={r.href}
                        {...(r.external
                          ? {
                              target: "_blank",
                              rel: "noopener noreferrer nofollow",
                            }
                          : {})}
                        className="hover:text-tika"
                      >
                        {r.value}
                      </a>
                    ) : (
                      r.value
                    )}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        ) : (
          <p className="ed-card mt-5 p-5 text-center text-mute">
            {d.noDetails}
          </p>
        )}
        {/* Places Authority or a member listed have no OpenStreetMap credit or link. */}
        {place.osmUrl && (
          <OsmAttribution osmUrl={place.osmUrl} className="mt-3" />
        )}

        {/* Every member can add photos of the food, rooms or clothes. */}
        <section aria-labelledby="photos-h" className="mt-8">
          <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-line pb-2">
            <h2
              id="photos-h"
              className="font-serif text-[1.375rem] leading-none"
            >
              {m.photos}
            </h2>
            {place.photos.length > 0 && (
              <span className="text-[0.75rem] text-mute tabular-nums">
                {place.photos.length}
              </span>
            )}
          </div>
          {place.photos.length > 0 ? (
            <ul className="grid grid-cols-3 gap-1.5">
              {place.photos.map((p) => (
                <li
                  key={p.id}
                  className="relative aspect-square overflow-hidden rounded-lg bg-gold-pale"
                >
                  <a href={p.url} target="_blank" rel="noopener">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.url}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </a>
                  {(p.userId === me || viewer.isAdmin) && (
                    <span className="absolute right-1 bottom-1">
                      <RemovePlacePhoto photoId={p.id} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[0.9375rem] text-mute">{m.noPhotos}</p>
          )}
          <div className="mt-4">
            <AddPlacePhotos placeId={place.rowId} />
          </div>
        </section>

        <Reviews
          kind="place"
          targetId={place.rowId}
          summary={reviews}
          viewerId={me}
          isAdmin={viewer.isAdmin}
          canReview={place.addedById !== me}
          cantReviewNote={copy.reviews.ownPlace}
        />

        {canRemovePlace && (
          <div className="mt-8">
            <RemoveMemberPlace placeId={place.rowId} />
          </div>
        )}
      </div>
    </main>
  );
}

/** "Member pick": outlined in gold, or filled on top of a photo. */
function MemberBadge({
  label,
  solid = false,
}: {
  label: string;
  solid?: boolean;
}) {
  return (
    <span
      className={`mp-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.6875rem] font-medium ${solid ? "!border-transparent bg-paper/90 backdrop-blur" : ""}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-3 w-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
      </svg>
      {label}
    </span>
  );
}
