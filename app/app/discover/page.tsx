import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { CoverStory, ExploreTile } from "@/components/editorial";
import { copy } from "@/content/copy";
import { fieldConfig } from "@/content/fields";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { latestArticles } from "@/lib/editorial";
import { listFields } from "@/lib/queries";
import { cssVars } from "@/lib/css-vars";

export const metadata = { title: "Articles" };

/**
 * Every published article, magazine-style: search, field chips, the newest piece as a cover
 * story, then a grid of picture tiles. With no field picked, the member's own field comes first.
 */
export default async function DiscoverPage({ searchParams }: PageProps<"/app/discover">) {
  const viewer = await requireAppAccess();
  const t = copy.app.discover;
  const ed = copy.editorial;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const slug = typeof sp.field === "string" ? sp.field : null;
  const [field, fields] = await Promise.all([slug ? db.field.findUnique({ where: { slug } }) : null, listFields()]);
  const articles = await latestArticles({ fieldId: field?.id, take: 30, q: q || undefined });

  // The newest piece leads; with no filter, the member's own field comes next.
  const [cover, ...more] = articles;
  const own = viewer.user.fieldId;
  const rest = field || q || !own ? more : [...more.filter((x) => x.fieldId === own), ...more.filter((x) => x.fieldId !== own)];

  const link = (fieldSlug: string | null) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (fieldSlug) params.set("field", fieldSlug);
    const qs = params.toString();
    return `/app/discover${qs ? `?${qs}` : ""}`;
  };
  const chip = (on: boolean) =>
    `flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[0.8125rem] transition-colors ${on ? "bg-ink text-ivory" : "bg-gold-pale text-ink hover:bg-line"}`;

  return (
    <main>
      <AppHeader label={t.heading} title={field?.name ?? t.title}>
        <p className="mt-2 text-[0.875rem] text-mute">{field ? fieldConfig(field.slug).heroText : t.intro}</p>
      </AppHeader>

      <div className="mx-auto max-w-xl px-5 pt-5 pb-10">
        <form className="ig-input flex items-center gap-2 rounded-full pr-1.5 pl-4" role="search">
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-mute" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5" />
          </svg>
          <label htmlFor="d-q" className="sr-only">
            {t.search}
          </label>
          <input id="d-q" name="q" type="search" defaultValue={q} placeholder={t.search} className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-mute" />
          {field && <input type="hidden" name="field" value={field.slug} />}
          <button type="submit" className="ig-send min-h-9 rounded-full px-3 text-sm">
            {copy.articles.searchButton}
          </button>
        </form>

        <nav aria-label={ed.fields} className="swipe-rail -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
          <Link href={link(null)} aria-current={field ? undefined : "page"} className={chip(!field)}>
            {ed.allFields}
          </Link>
          {fields.map((f) => (
            <Link key={f.id} href={link(f.slug)} aria-current={field?.id === f.id ? "page" : undefined} className={chip(field?.id === f.id)}>
              <span className="ed-dot" style={cssVars({ "--tag": fieldConfig(f.slug).accent })} aria-hidden="true" />
              {f.name}
            </Link>
          ))}
        </nav>

        {q && (
          <p className="mt-4 text-[0.875rem] text-mute">
            {t.results(articles.length, q)}{" "}
            <Link href={link(field?.slug ?? null)} className="text-tika hover:underline">
              {t.clear}
            </Link>
          </p>
        )}

        {!cover ? (
          <div className="ed-card mt-6 p-8 text-center">
            <p className="font-serif text-[1.25rem]">{q ? t.noResults : t.empty}</p>
          </div>
        ) : (
          <>
            <div className="mt-5">
              <CoverStory article={cover} />
            </div>
            {rest.length > 0 && (
              <section aria-labelledby="more-h" className="mt-8">
                <h2 id="more-h" className="mb-3 font-serif text-[1.5rem]">
                  {t.more}
                </h2>
                <ul className="grid grid-cols-2 gap-3">
                  {rest.map((x) => (
                    <li key={x.id}>
                      <ExploreTile article={x} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
