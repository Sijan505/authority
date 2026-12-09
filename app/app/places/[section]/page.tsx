import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { AutoRefresh } from "@/components/AutoRefresh";
import { SignInButton } from "@/components/AuthButtons";
import { LocationSync } from "@/components/LocationSync";
import { OsmAttribution, PickBadge, PlacesNotice } from "@/components/places";
import { browseCities, distanceOptions, sectionByKey } from "@/config/places";
import { copy } from "@/content/copy";
import { requireAppAccess } from "@/lib/access";
import { type ListItem, formatDistance, parseFilters, resolveCity } from "@/lib/places/logic";
import { listSection } from "@/lib/places/service";

// A first visit starts a background sync from OpenStreetMap (after()), which needs time to finish.
export const maxDuration = 300;

export async function generateMetadata({ params }: PageProps<"/app/places/[section]">) {
  const section = sectionByKey((await params).section);
  return { title: section?.name ?? "Places" };
}

/** Gaas, Baas or Kapas: places in the viewer's city, from OpenStreetMap. Anyone signed in. */
export default async function PlacesList({ params, searchParams }: PageProps<"/app/places/[section]">) {
  const section = sectionByKey((await params).section);
  if (!section) notFound();
  const sp = await searchParams;
  const t = copy.places;
  const viewer = await requireAppAccess();

  const header = (
    <AppHeader label={section.kicker} title={section.name}>
      <p className="mt-2 text-sm text-mute">{section.description}</p>
    </AppHeader>
  );

  if (!viewer || viewer.suspended) {
    return (
      <main>
        {header}
        <div className="mx-auto max-w-xl px-5 pt-8 pb-12">
          <div className="border border-gold/50 bg-paper/70 p-6">
            <h2 className="font-serif text-[1.5rem] font-light">{t.signIn.heading}</h2>
            <p className="mt-2 text-mute">{t.signIn.body}</p>
            <SignInButton label={t.signIn.cta} callbackUrl={`/app/places/${section.key}`} className="btn mt-5" />
          </div>
        </div>
      </main>
    );
  }

  const { city, canPick } = resolveCity(viewer.user.city, sp.city);
  const base = `/app/places/${section.key}`;

  if (!city) {
    return (
      <main>
        {header}
        <div className="mx-auto max-w-xl px-5 pt-8 pb-12">
          <div className="border border-line bg-paper/70 p-6">
            <h2 className="font-serif text-[1.5rem] leading-tight font-light">{t.pickCity.heading}</h2>
            <p className="mt-2 text-mute">{t.pickCity.body}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {browseCities.map((c) => (
                <Link key={c} href={`${base}?city=${c}`} className="btn btn-sm">
                  {c}
                </Link>
              ))}
            </div>
            <Link href="/app/account#city" className="link mt-5 inline-block text-sm">
              {t.pickCity.account}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const filters = parseFilters(section, sp);
  const filtered = filters.category !== null || filters.maxKm !== null;
  const self = `${base}${canPick ? `?city=${city}` : ""}`;
  let result: Awaited<ReturnType<typeof listSection>> | null = null;
  try {
    result = await listSection(section, city, filters);
  } catch (err) {
    console.error(`[places] list ${section.key} ${city}:`, err);
  }
  const detailHref = (id: string) => `${base}/${id}${canPick ? `?city=${city}` : ""}`;

  return (
    <main>
      {header}
      <div className="mx-auto max-w-xl px-5 pt-6 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[0.6875rem] font-semibold tracking-[0.22em] text-tika uppercase">{t.in(city)}</p>
          {canPick && (
            <Link href={base} className="link text-sm">
              {t.changeCity}
            </Link>
          )}
        </div>

        <form method="get" action={base} className="mt-4 grid grid-cols-2 gap-3 border-y border-line py-4" aria-label={t.filters.heading}>
          {canPick && <input type="hidden" name="city" value={city} />}
          <label className="text-[0.75rem] text-mute">
            {t.filters.category}
            <select name="category" defaultValue={filters.category ?? ""} className="input mt-1 py-1.5 text-base">
              <option value="">{t.filters.allCategories}</option>
              {section.categories.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[0.75rem] text-mute">
            {t.filters.distance}
            <select name="maxKm" defaultValue={filters.maxKm ?? ""} className="input mt-1 py-1.5 text-base">
              <option value="">{t.filters.anyDistance}</option>
              {distanceOptions.map((km) => (
                <option key={km} value={km}>
                  {t.filters.within(km)}
                </option>
              ))}
            </select>
          </label>
          <label className="col-span-2 text-[0.75rem] text-mute">
            {t.filters.sort}
            <select name="sort" defaultValue={filters.sort} className="input mt-1 py-1.5 text-base">
              <option value="order">{t.filters.sortOrder}</option>
              <option value="distance">{t.filters.sortDistance}</option>
            </select>
          </label>
          <div className="col-span-2 flex items-center gap-4">
            <button type="submit" className="btn btn-sm">
              {t.filters.apply}
            </button>
            {(filtered || filters.sort !== "order") && (
              <Link href={self} className="link text-sm">
                {t.filters.reset}
              </Link>
            )}
          </div>
        </form>

        {result && !result.syncing && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[0.8125rem] text-mute">{result.origin.kind === "you" ? t.location.you : t.location.centre(city)}</p>
            <LocationSync hasLocation={result.origin.kind === "you"} labels={{ use: t.location.use, denied: t.location.denied, unavailable: t.location.unavailable }} />
          </div>
        )}

        <div className="mt-6">
          {!result ? (
            <PlacesNotice heading={t.error.heading} body={t.error.body} action={{ href: self, label: t.error.retry }} />
          ) : result.syncing ? (
            <>
              <AutoRefresh seconds={10} />
              <PlacesNotice heading={t.syncing.heading} body={t.syncing.body(city)} action={{ href: self, label: t.syncing.refresh }} />
            </>
          ) : result.items.length === 0 ? (
            <PlacesNotice heading={t.empty.heading} body={filtered ? t.empty.filtered : t.empty.body(city)} />
          ) : (
            <>
              <p className="mb-3 text-[0.75rem] tracking-[0.12em] text-mute uppercase">{t.count(result.items.length)}</p>
              <ul className="space-y-3">
                {result.items.map((item) => (
                  <PlaceRow key={item.placeId} item={item} href={detailHref(item.placeId)} />
                ))}
              </ul>
            </>
          )}
          <OsmAttribution className="mt-5" />
        </div>
      </div>
    </main>
  );
}

function PlaceRow({ item, href }: { item: ListItem; href: string }) {
  const t = copy.places;
  const distance = formatDistance(item.distanceKm, item.distanceFrom);
  return (
    <li className={`border bg-paper/70 p-4 ${item.authorityPick ? "border-tika/60" : "border-line"}`}>
      {item.authorityPick && <PickBadge label={t.pick} />}
      <div className="mt-1 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-serif text-[1.25rem] leading-snug">{item.name}</h3>
          <p className="text-[0.8125rem] text-mute">{[item.type, distance].filter(Boolean).join(" · ")}</p>
        </div>
        <Link href={href} className="btn btn-sm shrink-0" aria-label={`${t.open} ${item.name}`}>
          {t.open}
        </Link>
      </div>
      {item.authorityNote && <p className="mt-2 font-serif text-[0.9375rem] italic">{item.authorityNote}</p>}
    </li>
  );
}
