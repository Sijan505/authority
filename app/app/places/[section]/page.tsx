import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SignInButton } from "@/components/AuthButtons";
import { sectionLook } from "@/components/places";
import { sectionByKey } from "@/config/places";
import { placeText } from "@/content/place-submissions";
import { canOpenApp, getViewer } from "@/lib/access";
import { type PublishedPlace, listPublished } from "@/lib/places/submissions";

export async function generateMetadata({ params }: PageProps<"/app/places/[section]">) {
  const section = sectionByKey((await params).section);
  return { title: section?.name ?? "Places" };
}

const t = placeText;

/**
 * Gaas, Baas or Kapas: places members added and an admin approved, newest first, filtered by
 * category. No distances and no location: every member sees the same list. "Add your place" sits
 * at the top; signed-out visitors are asked to sign in.
 */
export default async function PlacesList({ params, searchParams }: PageProps<"/app/places/[section]">) {
  const section = sectionByKey((await params).section);
  if (!section) notFound();
  const sp = await searchParams;
  const viewer = await getViewer();
  const look = sectionLook(section.key);
  const base = `/app/places/${section.key}`;

  const banner = (
    <div className="world-card relative overflow-hidden rounded-2xl p-5" style={look.style}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-medium tracking-[0.2em] uppercase opacity-80">{section.kicker}</p>
          <h1 className="mt-1 font-serif text-[2.25rem] leading-none">{section.name}</h1>
        </div>
        {look.deva && (
          <span lang="ne" className="font-deva text-[3.25rem] leading-none opacity-80" aria-hidden="true">
            {look.deva}
          </span>
        )}
      </div>
      <p className="mt-3 max-w-[34ch] text-[0.875rem] leading-snug opacity-85">{section.description}</p>
    </div>
  );

  if (!viewer || viewer.suspended) {
    return (
      <main>
        <AppHeader label={section.kicker} />
        <div className="mx-auto max-w-xl px-5 pt-5 pb-12 lg:max-w-5xl">
          {banner}
          <div className="ed-card mt-6 p-6 text-center">
            <h2 className="font-serif text-[1.5rem]">{t.list.signIn.heading}</h2>
            <p className="mt-2 text-mute">{t.list.signIn.body}</p>
            <SignInButton label={t.list.signIn.cta} callbackUrl={base} className="btn mt-5 w-full !rounded-full" />
          </div>
        </div>
      </main>
    );
  }
  if (!canOpenApp(viewer)) redirect("/app/locked");

  const category = typeof sp.category === "string" && section.categories.some((c) => c.key === sp.category) ? sp.category : null;
  const places = await listPublished(section, category);
  const chip = (on: boolean) => `shrink-0 rounded-full px-3.5 py-1.5 text-[0.8125rem] transition-colors ${on ? "bg-ink text-ivory" : "bg-gold-pale text-ink hover:bg-line"}`;

  return (
    <main>
      <AppHeader label={section.kicker} />
      <div className="mx-auto max-w-xl px-5 pt-5 pb-12 lg:max-w-5xl">
        {banner}

        {/* Add your place: at the top, for every member. */}
        <Link href={`${base}/new`} className="mp-cta ed-lift mt-5 flex items-center gap-4 rounded-2xl p-4 pl-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-ivory">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="ed-kicker block text-tika">{t.cta.kicker}</span>
            <span className="mt-0.5 block font-serif text-[1.25rem] leading-tight">{t.cta.heading}</span>
            <span className="mt-0.5 block text-[0.8125rem] text-mute">{t.cta.body}</span>
          </span>
          <span className="text-mute" aria-hidden="true">
            ›
          </span>
        </Link>
        <p className="mt-2 text-right">
          <Link href="/app/places/mine" className="text-[0.8125rem] text-tika hover:underline">
            {t.list.mine} ›
          </Link>
        </p>

        <nav aria-label="Category" className="swipe-rail -mx-5 mt-4 flex gap-2 overflow-x-auto px-5">
          <Link href={base} aria-current={category ? undefined : "page"} className={chip(!category)}>
            {t.list.all}
          </Link>
          {section.categories.map((c) => (
            <Link key={c.key} href={category === c.key ? base : `${base}?category=${c.key}`} aria-current={category === c.key ? "page" : undefined} className={chip(category === c.key)}>
              {c.label}
            </Link>
          ))}
        </nav>

        {places.length === 0 ? (
          <p className="ed-card mt-5 p-6 text-center text-mute">{category ? t.list.emptyFiltered : t.list.empty}</p>
        ) : (
          <ul className="mt-5 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3">
            {places.map((p) => (
              <PlaceCard key={p.id} place={p} href={`${base}/${p.osmId}`} look={look.style} />
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}

/** First photo, name, area, highlights as small tags, and "Added by". */
function PlaceCard({ place, href, look }: { place: PublishedPlace; href: string; look: React.CSSProperties }) {
  return (
    <li>
      <Link href={href} aria-label={`${t.list.open} ${place.name}`} className="ed-card ed-lift block h-full overflow-hidden">
        <span className="ed-art relative block aspect-[4/3] w-full" style={look}>
          {place.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={place.cover} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <span className="ed-art-letter font-serif text-[3.5rem] italic">{place.name.charAt(0)}</span>
          )}
          {place.type && <span className="absolute top-2.5 left-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[0.6875rem] font-medium text-white">{place.type}</span>}
        </span>
        <span className="block p-3.5">
          <span className="line-clamp-2 font-serif text-[1.1875rem] leading-snug">{place.name}</span>
          {place.area && <span className="mt-0.5 block truncate text-[0.8125rem] text-mute">{place.area}</span>}
          {place.highlights.length > 0 && (
            <span className="mt-2 flex flex-wrap gap-1.5">
              {place.highlights.map((h) => (
                <span key={h} className="rounded-full bg-[#b07a14]/10 px-2 py-0.5 text-[0.6875rem] text-[#7a5410] dark:text-[#e2b65a]">
                  {h}
                </span>
              ))}
            </span>
          )}
          {place.addedBy && <span className="mt-2.5 block truncate text-[0.75rem] text-mute">{t.list.addedBy(place.addedBy)}</span>}
        </span>
      </Link>
    </li>
  );
}
