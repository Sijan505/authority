import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { AutoRefresh } from "@/components/AutoRefresh";
import { SignInButton } from "@/components/AuthButtons";
import { LocationSync } from "@/components/LocationSync";
import {
  OsmAttribution,
  PickBadge,
  PlacesNotice,
  sectionLook,
} from "@/components/places";
import { type BrowseCity, browseCities, distanceOptions, sectionByKey } from "@/config/places";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { Avatar } from "@/components/Avatar";
import { formatDistance, parseFilters, resolveCity } from "@/lib/places/logic";
import { type PlaceListItem, listSection } from "@/lib/places/service";
import { CardRating } from "@/components/Stars";

// A first visit starts a background sync from OpenStreetMap (after()), which needs time to finish.
export const maxDuration = 300;

export async function generateMetadata({
  params,
}: PageProps<"/app/places/[section]">) {
  const section = sectionByKey((await params).section);
  return { title: section?.name ?? "Places" };
}

/**
 * Gaas, Baas or Kapas in the viewer's city: Authority's picks, then members' own picks.
 * Admins choose any city, or All cities (?city=all) to see every city's lists one after another.
 */
export default async function PlacesList({
  params,
  searchParams,
}: PageProps<"/app/places/[section]">) {
  const section = sectionByKey((await params).section);
  if (!section) notFound();
  const sp = await searchParams;
  const t = copy.places;
  const viewer = await requireAppAccess();

  const look = sectionLook(section.key);
  const banner = (cityLine?: React.ReactNode) => (
    <div
      className="world-card relative overflow-hidden rounded-2xl p-5"
      style={look.style}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-medium tracking-[0.2em] uppercase opacity-80">
            {section.kicker}
          </p>
          <h1 className="mt-1 font-serif text-[2.25rem] leading-none">
            {section.name}
          </h1>
        </div>
        {look.deva && (
          <span
            lang="ne"
            className="font-deva text-[3.25rem] leading-none opacity-80"
            aria-hidden="true"
          >
            {look.deva}
          </span>
        )}
      </div>
      <p className="mt-3 max-w-[30ch] text-[0.875rem] leading-snug opacity-85">
        {section.description}
      </p>
      {cityLine}
    </div>
  );
  const header = (
    <>
      <AppHeader label={section.kicker} />
      <div className="mx-auto max-w-xl px-5 pt-5">{banner()}</div>
    </>
  );

  if (!viewer || viewer.suspended) {
    return (
      <main>
        {header}
        <div className="mx-auto max-w-xl px-5 pt-8 pb-12">
          <div className="ed-card p-6 text-center">
            <h2 className="font-serif text-[1.5rem]">{t.signIn.heading}</h2>
            <p className="mt-2 text-mute">{t.signIn.body}</p>
            <SignInButton
              label={t.signIn.cta}
              callbackUrl={`/app/places/${section.key}`}
              className="btn mt-5 w-full !rounded-full"
            />
          </div>
        </div>
      </main>
    );
  }

  const { city, canPick } = resolveCity(viewer.user.city, sp.city, viewer.isAdmin);
  const base = `/app/places/${section.key}`;
  // Admins only: every covered city at once.
  const allCities = viewer.isAdmin && sp.city === "all";

  if (!city && !allCities) {
    return (
      <main>
        {header}
        <div className="mx-auto max-w-xl px-5 pt-5 pb-12">
          <div className="ed-card p-6">
            <h2 className="font-serif text-[1.5rem] leading-tight">
              {t.pickCity.heading}
            </h2>
            <p className="mt-2 text-mute">{t.pickCity.body}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {viewer.isAdmin && (
                <Link
                  href={`${base}?city=all`}
                  className="btn btn-sm btn-alt !rounded-full"
                >
                  {t.allCities}
                </Link>
              )}
              {browseCities.map((c) => (
                <Link
                  key={c}
                  href={`${base}?city=${c}`}
                  className="btn btn-sm !rounded-full"
                >
                  {c}
                </Link>
              ))}
            </div>
            <Link
              href="/app/account#city"
              className="link mt-5 inline-block text-sm"
            >
              {t.pickCity.account}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const filters = parseFilters(section, sp);
  const filtered = filters.category !== null || filters.maxKm !== null;
  const cityParam = allCities ? "all" : city!;
  const self = `${base}${canPick ? `?city=${cityParam}` : ""}`;
  const lists = await Promise.all(
    (allCities ? browseCities : [city!]).map(async (c: BrowseCity) => {
      try {
        return { city: c, result: await listSection(section, c, filters) };
      } catch (err) {
        console.error(`[places] list ${section.key} ${c}:`, err);
        return { city: c, result: null };
      }
    }),
  );
  const result = allCities ? null : lists[0].result;
  const detailHref = (id: string, c: BrowseCity) =>
    `${base}/${id}${canPick ? `?city=${c}` : ""}`;
  const newHref = `${base}/new${canPick ? `?city=${cityParam}` : ""}`;
  const m = t.member;
  // Members add their own picks here, alongside Authority's.
  const addCard = (
    <Link
      href={newHref}
      className="mp-cta ed-lift flex items-center gap-4 rounded-2xl p-4 pl-5"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-ivory">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="ed-kicker block text-tika">{m.cta.kicker}</span>
        <span className="mt-0.5 block font-serif text-[1.25rem] leading-tight">
          {m.cta.heading(section.name)}
        </span>
        <span className="mt-0.5 block text-[0.8125rem] text-mute">
          {m.cta.body}
        </span>
      </span>
      <span className="text-mute" aria-hidden="true">
        ›
      </span>
    </Link>
  );

  // Filter links keep the other choices; tapping the active chip again clears it.
  const href = (change: Record<string, string | null>) => {
    const params = new URLSearchParams();
    if (canPick) params.set("city", cityParam);
    const next = {
      category: filters.category,
      maxKm: filters.maxKm === null ? null : String(filters.maxKm),
      sort: filters.sort === "order" ? null : filters.sort,
      ...change,
    };
    for (const [k, v] of Object.entries(next)) if (v) params.set(k, v);
    const qs = params.toString();
    return `${base}${qs ? `?${qs}` : ""}`;
  };
  const chip = (on: boolean) =>
    `shrink-0 rounded-full px-3.5 py-1.5 text-[0.8125rem] transition-colors ${on ? "bg-ink text-ivory" : "bg-gold-pale text-ink hover:bg-line"}`;

  // One city's lists: Authority's picks, then members' picks (or a syncing / error notice).
  const cityResults = (c: BrowseCity, res: (typeof lists)[number]["result"]) => {
    const authorityItems = res?.items.filter((i) => i.authorityPick) ?? [];
    const memberItems = res?.items.filter((i) => i.memberPick) ?? [];
    return !res ? (
      <PlacesNotice
        heading={t.error.heading}
        body={t.error.body}
        action={{ href: self, label: t.error.retry }}
      />
    ) : res.syncing ? (
      <>
        <AutoRefresh seconds={10} />
        <PlacesNotice
          heading={t.syncing.heading}
          body={t.syncing.body(c)}
          action={{ href: self, label: t.syncing.refresh }}
        />
      </>
    ) : (
      <div className="space-y-8">
        {!allCities && addCard}
        <section aria-labelledby={`authority-h-${c}`}>
          <SectionTitle
            id={`authority-h-${c}`}
            title={t.authorityHeading}
            count={
              authorityItems.length
                ? t.count(authorityItems.length)
                : null
            }
          />
          {authorityItems.length === 0 ? (
            <PlacesNotice
              heading={t.empty.heading}
              body={filtered ? t.empty.filtered : t.empty.body(c)}
            />
          ) : (
            <ul className="space-y-3">
              {authorityItems.map((item, i) => (
                <PlaceRow
                  key={item.placeId}
                  item={item}
                  rank={i + 1}
                  href={detailHref(item.placeId, c)}
                  look={look.style}
                />
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby={`members-h-${c}`}>
          <SectionTitle
            id={`members-h-${c}`}
            title={t.membersHeading}
            count={
              memberItems.length
                ? t.membersCount(memberItems.length)
                : null
            }
          />
          {memberItems.length === 0 ? (
            <p className="ed-card p-5 text-center text-[0.9375rem] text-mute">
              {filtered ? t.empty.filtered : m.emptyMembers}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              {memberItems.map((item) => (
                <MemberTile
                  key={item.placeId}
                  item={item}
                  href={detailHref(item.placeId, c)}
                  look={look.style}
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  };

  return (
    <main>
      <AppHeader label={section.kicker} />
      <div className="mx-auto max-w-xl px-5 pt-5 pb-12">
        {banner(
          <div className="mt-4 flex items-center gap-2 text-[0.8125rem]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-paper/80 px-3 py-1 font-medium text-ink backdrop-blur">
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />
              </svg>
              {allCities ? t.allCities : city}
            </span>
            {canPick && (
              <Link
                href={base}
                className="underline underline-offset-2 opacity-85 hover:opacity-100"
              >
                {t.change}
              </Link>
            )}
          </div>,
        )}

        <nav
          aria-label={t.filters.category}
          className="swipe-rail -mx-5 mt-5 flex gap-2 overflow-x-auto px-5"
        >
          <Link
            href={href({ category: null })}
            aria-current={filters.category ? undefined : "page"}
            className={chip(!filters.category)}
          >
            {t.filters.allCategories}
          </Link>
          {section.categories.map((c) => (
            <Link
              key={c.key}
              href={href({
                category: filters.category === c.key ? null : c.key,
              })}
              aria-current={filters.category === c.key ? "page" : undefined}
              className={chip(filters.category === c.key)}
            >
              {c.label}
            </Link>
          ))}
        </nav>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <nav
            aria-label={t.filters.sort}
            className="inline-grid grid-cols-2 gap-1 rounded-full bg-gold-pale p-1"
          >
            {(["order", "distance"] as const).map((k) => (
              <Link
                key={k}
                href={href({ sort: k === "order" ? null : k })}
                aria-current={filters.sort === k ? "page" : undefined}
                className={`rounded-full px-3 py-1 text-[0.8125rem] transition-colors ${filters.sort === k ? "bg-paper font-medium text-ink shadow-sm" : "text-mute hover:text-ink"}`}
              >
                {k === "order"
                  ? t.filters.sortOrderShort
                  : t.filters.sortDistanceShort}
              </Link>
            ))}
          </nav>
          <nav
            aria-label={t.filters.distance}
            className="swipe-rail flex gap-1.5 overflow-x-auto"
          >
            {distanceOptions.map((km) => (
              <Link
                key={km}
                href={href({ maxKm: filters.maxKm === km ? null : String(km) })}
                aria-current={filters.maxKm === km ? "page" : undefined}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[0.75rem] transition-colors ${filters.maxKm === km ? "border-ink bg-ink text-ivory" : "border-line text-mute hover:text-ink"}`}
              >
                {t.filters.within(km)}
              </Link>
            ))}
          </nav>
        </div>
        {(filtered || filters.sort !== "order") && (
          <Link
            href={self}
            className="mt-2 inline-block text-[0.8125rem] text-tika hover:underline"
          >
            {t.filters.reset}
          </Link>
        )}

        {result && !result.syncing && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[0.8125rem] text-mute">
              {result.origin.kind === "you"
                ? t.location.you
                : t.location.centre(city!)}
            </p>
            <LocationSync
              hasLocation={result.origin.kind === "you"}
              labels={{
                use: t.location.use,
                denied: t.location.denied,
                unavailable: t.location.unavailable,
              }}
            />
          </div>
        )}

        <div className="mt-5">
          {allCities ? (
            <div className="space-y-12">
              {lists.map(({ city: c, result: res }) => (
                <section key={c} aria-labelledby={`city-h-${c}`}>
                  <h2
                    id={`city-h-${c}`}
                    className="mb-4 border-b border-line pb-2 font-serif text-[1.625rem]"
                  >
                    {c}
                  </h2>
                  {cityResults(c, res)}
                </section>
              ))}
            </div>
          ) : (
            cityResults(city!, result)
          )}
          <OsmAttribution className="mt-6" />
        </div>
      </div>
    </main>
  );
}

function SectionTitle({
  id,
  title,
  count,
}: {
  id: string;
  title: string;
  count: string | null;
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-line pb-2">
      <h2 id={id} className="font-serif text-[1.375rem] leading-none">
        {title}
      </h2>
      {count && <span className="text-[0.75rem] text-mute">{count}</span>}
    </div>
  );
}

/** A member's pick: their cover photo, the place, and who picked it. */
function MemberTile({
  item,
  href,
  look,
}: {
  item: PlaceListItem;
  href: string;
  look: React.CSSProperties;
}) {
  const t = copy.places;
  const distance = formatDistance(item.distanceKm, item.distanceFrom);
  return (
    <li>
      <Link
        href={href}
        aria-label={`${t.open} ${item.name}`}
        className="ed-card ed-lift block overflow-hidden"
      >
        <span
          className="ed-art relative block aspect-[4/5] w-full"
          style={look}
        >
          {item.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.cover}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <span className="ed-art-letter font-serif text-[3.5rem] italic">
              {item.name.charAt(0)}
            </span>
          )}
          <span
            className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/50 to-transparent"
            aria-hidden="true"
          />
          {item.type && (
            <span className="absolute bottom-2 left-2.5 text-[0.6875rem] font-medium tracking-[0.12em] text-white uppercase">
              {item.type}
            </span>
          )}
        </span>
        <span className="block p-3">
          <span className="line-clamp-2 font-serif text-[1.0625rem] leading-snug">
            {item.name}
          </span>
          <CardRating rating={item.rating} className="mt-1" />
          {distance && (
            <span className="mt-0.5 block truncate text-[0.75rem] text-mute">
              {distance}
            </span>
          )}
          {item.adder && (
            <span className="mt-2 flex items-center gap-1.5 text-[0.75rem] text-mute">
              <Avatar
                name={item.adder.name}
                image={item.adder.image}
                size={18}
              />
              <span className="truncate">{item.adder.name}</span>
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

function PlaceRow({
  item,
  href,
  rank,
  look,
}: {
  item: PlaceListItem;
  href: string;
  rank: number;
  look: React.CSSProperties;
}) {
  const t = copy.places;
  const distance = formatDistance(item.distanceKm, item.distanceFrom);
  return (
    <li>
      <Link
        href={href}
        aria-label={`${t.open} ${item.name}`}
        className={`ed-card ed-lift flex gap-3.5 p-3 ${item.authorityPick ? "!border-tika/50" : ""}`}
      >
        {/* Artwork in the section's colours, with the place's initial and its rank. */}
        <span
          className="ed-art relative h-20 w-20 shrink-0 overflow-hidden rounded-xl"
          style={look}
          aria-hidden="true"
        >
          {item.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.cover}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <span className="ed-art-letter font-serif text-[2.5rem] italic">
              {item.name.charAt(0)}
            </span>
          )}
          <span className="absolute top-1.5 left-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-paper/90 px-1 text-[0.6875rem] font-medium text-ink tabular-nums">
            {rank}
          </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center">
          {item.authorityPick && (
            <span className="mb-1">
              <PickBadge label={t.pick} />
            </span>
          )}
          <span className="block truncate font-serif text-[1.1875rem] leading-snug">
            {item.name}
          </span>
          <CardRating rating={item.rating} className="mt-0.5" />
          <span className="mt-0.5 flex items-center gap-1.5 text-[0.8125rem] text-mute">
            {item.type && <span className="truncate">{item.type}</span>}
            {item.type && distance && <span aria-hidden="true">·</span>}
            {distance && <span className="shrink-0">{distance}</span>}
          </span>
          {item.authorityNote && (
            <span className="mt-1 line-clamp-2 font-serif text-[0.875rem] italic">
              {item.authorityNote}
            </span>
          )}
        </span>
        <span className="self-center text-mute" aria-hidden="true">
          ›
        </span>
      </Link>
    </li>
  );
}
