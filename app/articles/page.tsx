import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import { clearArticleFilter, removeArticleField } from "@/app/actions/article-filter";
import { CoverPhoto, formatDate } from "@/components/ArticleCard";
import { ArticleFilterSheet } from "@/components/ArticleFilter";
import { copy } from "@/content/copy";
import { filterFields, readArticleFilter } from "@/lib/article-filter-server";
import { db } from "@/lib/db";
import { publishedWhere } from "@/lib/queries";
import "@/components/article-filter.css";

export const metadata = { title: "Articles" };

const PAGE_SIZE = 12;
const MAX_PAGES = 50;

const select = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  authorName: true,
  publishedAt: true,
  field: { select: { slug: true, name: true } },
  photos: { where: { isCover: true }, take: 1, select: { id: true } },
} as const;
const orderBy = [{ publishedAt: "desc" as const }, { id: "desc" as const }];

/**
 * Every published article, newest first, 12 at a time. The app's Articles tab opens it. Open to
 * everyone. The filter saved on this device (components/ArticleFilter.tsx) puts the picked fields
 * first, or shows only them. Old links with ?field=food still go straight to /fields/food.
 */
export default async function ArticlesPage({ searchParams }: PageProps<"/articles">) {
  await connection();
  const sp = await searchParams;
  const slug = typeof sp.field === "string" ? sp.field.trim().toLowerCase() : "";
  if (/^[a-z0-9-]{1,40}$/.test(slug)) permanentRedirect(`/fields/${slug}`);
  const page = Math.min(MAX_PAGES, Math.max(1, Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1));
  const t = copy.articles;
  const f = t.filter;

  const { fields, total } = await filterFields();
  const filter = await readArticleFilter(fields.map((x) => x.slug));
  const picked = fields.filter((x) => filter.fields.includes(x.slug));
  const pickedIds = picked.map((x) => x.id);
  const want = page * PAGE_SIZE + 1; // one more than we show, to know whether there is a next page

  // Picked fields first (or only), then everything else, each newest first.
  let rows = await db.article.findMany({
    where: { ...publishedWhere(), ...(pickedIds.length ? { fieldId: { in: pickedIds } } : {}) },
    orderBy,
    take: want,
    select,
  });
  if (pickedIds.length && !filter.only && rows.length < want) {
    rows = rows.concat(await db.article.findMany({ where: { ...publishedWhere(), fieldId: { notIn: pickedIds } }, orderBy, take: want - rows.length, select }));
  }
  const shownTotal = filter.only ? picked.reduce((n, x) => n + x.count, 0) : total;
  const hasMore = rows.length > page * PAGE_SIZE;
  const articles = rows.slice(0, page * PAGE_SIZE);

  return (
    <main className="mx-auto max-w-xl px-[18px] pt-6 pb-12">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-[2rem] leading-tight">{t.heading}</h1>
        <ArticleFilterSheet fields={fields} initial={filter} total={total} />
      </div>

      {picked.length > 0 ? (
        <div className="mt-4 flex flex-col gap-3">
          <ul className="flex flex-wrap gap-1.5">
            {picked.map((x) => (
              <li key={x.slug}>
                <form action={removeArticleField}>
                  <input type="hidden" name="field" value={x.slug} />
                  <button type="submit" className="af-chip" aria-label={f.remove(x.name)}>
                    {x.name} <span aria-hidden="true">✕</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
          <div className="af-sum">
            <span>
              {f.showing} <b>{filter.only ? f.showingOf(shownTotal, total) : f.count(total)}</b>
              {!filter.only && ` · ${picked.map((x) => x.name).join(", ")} ${f.first}`}
            </span>
            <span className="flex shrink-0 gap-4">
              <Link href="/articles/filter" className="af-gold-text font-bold">
                {f.edit}
              </Link>
              <form action={clearArticleFilter}>
                <button type="submit" className="af-gold-text font-bold">
                  {f.clearAll}
                </button>
              </form>
            </span>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-[0.875rem] text-mute">
          <Link href="/fields" className="link">
            {copy.fields.intro}
          </Link>
        </p>
      )}

      {articles.length ? (
        <ul className="mt-5 flex flex-col gap-3">
          {articles.map((a) => (
            <li key={a.id}>
              <Link href={`/articles/${a.slug}`} className="af-card">
                <span className="min-w-0 flex-1">
                  <span className="af-card-k">{a.field.name}</span>
                  <span className="af-card-t">{a.title}</span>
                  {a.excerpt && <span className="mt-1.5 line-clamp-2 block text-[0.8125rem] leading-snug text-mute">{a.excerpt}</span>}
                  <span className="mt-2 block text-[0.71875rem] text-mute">
                    {a.authorName}
                    {a.publishedAt && <> · {formatDate(a.publishedAt)}</>}
                  </span>
                </span>
                {a.photos[0] && <CoverPhoto id={a.photos[0].id} sizes="88px" className="h-[88px] w-[88px] shrink-0 rounded-xl" />}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-12 text-center text-mute">{t.empty}</p>
      )}

      {hasMore && page < MAX_PAGES && (
        <p className="mt-8 text-center">
          <Link href={`/articles?page=${page + 1}`} scroll={false} className="af-btn af-ghost mx-auto w-48">
            {copy.fields.loadMore}
          </Link>
        </p>
      )}
      {picked.length > 0 && <p className="mt-8 text-center text-[0.75rem] text-mute">{f.saved}</p>}
    </main>
  );
}
