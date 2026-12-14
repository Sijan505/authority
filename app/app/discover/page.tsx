import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { CoverStory, ExploreTile } from "@/components/editorial";
import { copy } from "@/content/copy";
import { fieldConfig } from "@/content/fields";
import { requireAppAccess } from "@/lib/access";
import { db } from "@/lib/db";
import { latestArticles } from "@/lib/editorial";
import { listFields, publishedWhere } from "@/lib/queries";
import { cssVars } from "@/lib/css-vars";

export const metadata = { title: "Articles" };

/**
 * Articles, one field at a time. With no field picked, the member chooses one (their own field
 * first); a field's page shows only that field's articles, magazine-style: search, the newest
 * piece as a cover story, then a grid of picture tiles.
 */
export default async function DiscoverPage({ searchParams }: PageProps<"/app/discover">) {
  const viewer = await requireAppAccess();
  const t = copy.app.discover;
  const ed = copy.editorial;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const slug = typeof sp.field === "string" ? sp.field.slice(0, 40) : null;
  const [field, fields] = await Promise.all([slug ? db.field.findUnique({ where: { slug } }) : null, listFields()]);

  if (!field) return <FieldPicker fields={fields} ownFieldId={viewer.user.fieldId} />;

  const articles = await latestArticles({ fieldId: field.id, take: 30, q: q || undefined });
  const [cover, ...rest] = articles;

  const link = (fieldSlug: string) => {
    const params = new URLSearchParams({ field: fieldSlug });
    if (q) params.set("q", q);
    return `/app/discover?${params}`;
  };
  const chip = (on: boolean) =>
    `flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[0.8125rem] transition-colors ${on ? "bg-ink text-ivory" : "bg-gold-pale text-ink hover:bg-line"}`;

  return (
    <main>
      <AppHeader
        label={t.heading}
        title={field.name}
        right={
          <Link href="/app/discover" className="mt-1 shrink-0 text-[0.875rem] text-tika hover:underline">
            {t.allFields}
          </Link>
        }
      >
        <p className="mt-2 text-[0.875rem] text-mute">{fieldConfig(field.slug).heroText}</p>
      </AppHeader>

      <div className="mx-auto max-w-xl px-5 pt-5 pb-10">
        <form className="ig-input flex items-center gap-2 rounded-full pr-1.5 pl-4" role="search">
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-mute" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5" />
          </svg>
          <label htmlFor="d-q" className="sr-only">
            {t.searchIn(field.name)}
          </label>
          <input id="d-q" name="q" type="search" defaultValue={q} placeholder={t.searchIn(field.name)} className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-mute" />
          <input type="hidden" name="field" value={field.slug} />
          <button type="submit" className="ig-send min-h-9 rounded-full px-3 text-sm">
            {copy.articles.searchButton}
          </button>
        </form>

        <nav aria-label={ed.fields} className="swipe-rail -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
          {fields.map((f) => (
            <Link key={f.id} href={link(f.slug)} aria-current={field.id === f.id ? "page" : undefined} className={chip(field.id === f.id)}>
              <span className="ed-dot" style={cssVars({ "--tag": fieldConfig(f.slug).accent })} aria-hidden="true" />
              {f.name}
            </Link>
          ))}
        </nav>

        {q && (
          <p className="mt-4 text-[0.875rem] text-mute">
            {t.results(articles.length, q)}{" "}
            <Link href={`/app/discover?field=${field.slug}`} className="text-tika hover:underline">
              {t.clear}
            </Link>
          </p>
        )}

        {!cover ? (
          <div className="ed-card mt-6 p-8 text-center">
            <p className="font-serif text-[1.25rem]">{q ? t.noResults : t.emptyField(field.name)}</p>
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

/** The first step: one card per field with its article count, the member's own field first. */
async function FieldPicker({ fields, ownFieldId }: { fields: Awaited<ReturnType<typeof listFields>>; ownFieldId: string | null }) {
  const t = copy.app.discover;
  const counts = await db.article.groupBy({ by: ["fieldId"], where: publishedWhere(), _count: { _all: true } });
  const countOf = (id: string) => counts.find((c) => c.fieldId === id)?._count._all ?? 0;
  const ordered = ownFieldId ? [...fields.filter((f) => f.id === ownFieldId), ...fields.filter((f) => f.id !== ownFieldId)] : fields;

  return (
    <main>
      <AppHeader label={t.heading} title={t.pickTitle}>
        <p className="mt-2 text-[0.875rem] text-mute">{t.pickIntro}</p>
      </AppHeader>

      <div className="mx-auto max-w-xl px-5 pt-5 pb-10">
        <ul className="grid gap-3">
          {ordered.map((f) => {
            const cfg = fieldConfig(f.slug);
            const own = f.id === ownFieldId;
            return (
              <li key={f.id}>
                <Link
                  href={`/app/discover?field=${f.slug}`}
                  className="ed-card flex items-center gap-4 p-4 transition-colors hover:bg-gold-pale"
                >
                  <span className="h-12 w-1.5 shrink-0 rounded-full" style={{ background: cfg.accent }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="font-serif text-[1.25rem]">{f.name}</span>
                      {own && <span className="text-[0.6875rem] tracking-[0.2em] text-mute uppercase">{t.yourField}</span>}
                    </span>
                    <span className="mt-0.5 block text-[0.875rem] text-mute">{cfg.heroText}</span>
                    <span className="mt-1 block text-[0.8125rem] text-tika">{t.count(countOf(f.id))}</span>
                  </span>
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-mute" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
