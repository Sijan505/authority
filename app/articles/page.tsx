import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { connection } from "next/server";
import { CoverPhoto, FieldTag, formatDate } from "@/components/ArticleCard";
import { copy } from "@/content/copy";
import { db } from "@/lib/db";
import { publishedWhere } from "@/lib/queries";

export const metadata = { title: "Articles" };

const PAGE_SIZE = 12;
const MAX_PAGES = 50;

/**
 * Every published article, from every field, newest first, 12 at a time. The app's Articles tab
 * opens it. Open to everyone. Old links with ?field=food still go straight to /fields/food.
 */
export default async function ArticlesPage({ searchParams }: PageProps<"/articles">) {
  await connection();
  const sp = await searchParams;
  const slug = typeof sp.field === "string" ? sp.field.trim().toLowerCase() : "";
  if (/^[a-z0-9-]{1,40}$/.test(slug)) permanentRedirect(`/fields/${slug}`);
  const page = Math.min(MAX_PAGES, Math.max(1, Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1));
  const t = copy.articles;

  // One more than we show, to know whether there is a next page.
  const rows = await db.article.findMany({
    where: publishedWhere(),
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: page * PAGE_SIZE + 1,
    select: {
      id: true,
      slug: true,
      title: true,
      excerpt: true,
      authorName: true,
      publishedAt: true,
      field: { select: { slug: true, name: true } },
      photos: { where: { isCover: true }, take: 1, select: { id: true } },
    },
  });
  const hasMore = rows.length > page * PAGE_SIZE;
  const articles = rows.slice(0, page * PAGE_SIZE);

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16">
      <h1 className="text-4xl font-medium text-brown md:text-5xl">{t.heading}</h1>
      <p className="mt-3">
        <Link href="/fields" className="link">
          {copy.fields.intro}
        </Link>
      </p>
      <div className="mt-6 h-px bg-gold/40" role="presentation" />

      {articles.length ? (
        <ul className="mt-8 grid gap-8">
          {articles.map((a) => (
            <li key={a.id}>
              <article className="flex flex-col gap-4 sm:flex-row">
                {a.photos[0] && (
                  <Link href={`/articles/${a.slug}`} tabIndex={-1} aria-hidden="true" className="block shrink-0 sm:w-56">
                    <CoverPhoto id={a.photos[0].id} sizes="(min-width: 640px) 224px, 100vw" className="aspect-[16/10] w-full rounded" />
                  </Link>
                )}
                <div className="min-w-0">
                  <FieldTag slug={a.field.slug} name={a.field.name} />
                  <h2 className="mt-2 text-2xl leading-snug font-medium text-brown">
                    <Link href={`/articles/${a.slug}`} className="hover:underline hover:underline-offset-4">
                      {a.title}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-ink/80">
                    {t.by} {a.authorName}
                    {a.publishedAt && <> · {formatDate(a.publishedAt)}</>}
                  </p>
                  <p className="mt-2">{a.excerpt}</p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-12 text-center text-lg">No published articles yet.</p>
      )}

      {hasMore && page < MAX_PAGES && (
        <p className="mt-10 text-center">
          <Link href={`/articles?page=${page + 1}`} scroll={false} className="btn">
            {copy.fields.loadMore}
          </Link>
        </p>
      )}
    </main>
  );
}
