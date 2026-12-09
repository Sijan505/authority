import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/components/ArticleCard";
import { requireContributor } from "@/lib/access";
import { db } from "@/lib/db";
import { DeleteMyArticleButton } from "./forms";

export const metadata: Metadata = { title: "My articles" };

/** The contributor's own articles, drafts and published. */
export default async function MyArticles() {
  const viewer = await requireContributor();
  const articles = await db.article.findMany({
    where: { authorId: viewer.user.id },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, slug: true, status: true, publishedAt: true, updatedAt: true, field: { select: { name: true } } },
  });

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-medium text-brown">My articles</h1>
          <p className="mt-2 max-w-[56ch]">Write for Authority. Published articles are free for everyone to read, signed in or not.</p>
        </div>
        <Link href="/dashboard/articles/new" className="btn">
          Write an article
        </Link>
      </div>

      {articles.length === 0 ? (
        <p className="mt-12 text-lg">You haven&apos;t written anything yet.</p>
      ) : (
        <ul className="mt-10 border-t border-gold/30">
          {articles.map((a) => (
            <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-gold/30 py-5">
              <div>
                <Link href={`/dashboard/articles/${a.id}`} className="text-xl font-medium text-brown hover:underline">
                  {a.title}
                </Link>
                <p className="mt-1 text-sm">
                  {a.field.name} · {a.status === "PUBLISHED" ? `Published ${formatDate(a.publishedAt)}` : `Draft, edited ${formatDate(a.updatedAt)}`}
                </p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <Link href={`/articles/${a.slug}`} className="link">
                  {a.status === "PUBLISHED" ? "View" : "Preview"}
                </Link>
                <Link href={`/dashboard/articles/${a.id}`} className="link">
                  Edit
                </Link>
                <DeleteMyArticleButton id={a.id} title={a.title} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
