import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CoverPhoto } from "@/components/ArticleCard";
import { FieldTheme } from "@/components/FieldTheme";
import { copy } from "@/content/copy";
import { fieldConfig } from "@/content/fields";
import { db } from "@/lib/db";
import { publishedWhere } from "@/lib/queries";

const PAGE_SIZE = 12;
const MAX_PAGES = 50;

export async function generateMetadata({ params }: PageProps<"/fields/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const field = await db.field.findUnique({ where: { slug }, select: { name: true } });
  return field ? { title: `${field.name} · ${copy.fields.heading}`, description: fieldConfig(slug).heroText } : {};
}

/**
 * One field's published articles, newest first, 12 at a time. The field is filtered in the
 * database query. Open to everyone; an unknown slug is a 404.
 */
export default async function FieldArticlesPage({ params, searchParams }: PageProps<"/fields/[slug]">) {
  await connection();
  const { slug } = await params;
  const sp = await searchParams;
  const page = Math.min(MAX_PAGES, Math.max(1, Number.parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1));
  const t = copy.fields;

  const field = await db.field.findUnique({ where: { slug } });
  if (!field) notFound();

  // One more than we show, to know whether there is a next page.
  const rows = await db.article.findMany({
    where: { ...publishedWhere(), fieldId: field.id },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take: page * PAGE_SIZE + 1,
    select: {
      id: true,
      slug: true,
      title: true,
      excerpt: true,
      authorName: true,
      photos: { where: { isCover: true }, take: 1, select: { id: true } },
    },
  });
  const hasMore = rows.length > page * PAGE_SIZE;
  const articles = rows.slice(0, page * PAGE_SIZE);

  return (
    <FieldTheme slug={field.slug}>
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16">
        <h1 className="text-4xl font-medium text-brown md:text-5xl">{field.name}</h1>
        <p className="mt-3">
          <Link href="/fields" className="link">
            ← {t.back}
          </Link>
        </p>
        <div className="mt-6 h-px" style={{ background: "var(--accent)" }} role="presentation" />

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
                    <h2 className="text-2xl leading-snug font-medium text-brown">
                      <Link href={`/articles/${a.slug}`} className="hover:underline hover:underline-offset-4">
                        {a.title}
                      </Link>
                    </h2>
                    <p className="mt-1 text-sm text-ink/80">
                      {t.by} {a.authorName}
                    </p>
                    <p className="mt-2">{a.excerpt}</p>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-12 text-center text-lg">{t.empty}</p>
        )}

        {hasMore && page < MAX_PAGES && (
          <p className="mt-10 text-center">
            <Link href={`/fields/${field.slug}?page=${page + 1}`} scroll={false} className="btn">
              {t.loadMore}
            </Link>
          </p>
        )}
      </main>
    </FieldTheme>
  );
}
