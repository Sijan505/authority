import type { Metadata } from "next";
import Link from "next/link";
import { FieldTag, formatDate } from "@/components/ArticleCard";
import { FieldArt, StatCard, StatRow } from "@/components/editorial";
import { requireContributor } from "@/lib/access";
import { db } from "@/lib/db";
import { readMinutes } from "@/lib/editorial";
import { DeleteMyArticleButton } from "./forms";

export const metadata: Metadata = { title: "My articles" };

type Tab = "all" | "published" | "drafts";

function IconLink({ href, label, d }: { href: string; label: string; d: string }) {
  return (
    <Link href={href} aria-label={label} title={label} className="grid h-9 w-9 place-items-center rounded-full text-mute transition-colors hover:bg-gold-pale hover:text-ink">
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
    </Link>
  );
}

/** The contributor's own articles, drafts and published: stats, filters and a card per piece. */
export default async function MyArticles({ searchParams }: PageProps<"/dashboard/articles">) {
  const viewer = await requireContributor();
  const sp = await searchParams;
  const tab: Tab = sp.tab === "published" || sp.tab === "drafts" ? sp.tab : "all";

  const all = await db.article.findMany({
    where: { authorId: viewer.user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      body: true,
      status: true,
      publishedAt: true,
      updatedAt: true,
      field: { select: { slug: true, name: true } },
      _count: { select: { comments: { where: { removedAt: null } } } },
    },
  });
  const published = all.filter((a) => a.status === "PUBLISHED");
  const drafts = all.filter((a) => a.status !== "PUBLISHED");
  const comments = all.reduce((n, a) => n + a._count.comments, 0);
  const list = tab === "published" ? published : tab === "drafts" ? drafts : all;

  const tabs: { key: Tab; label: string; n: number }[] = [
    { key: "all", label: "All", n: all.length },
    { key: "published", label: "Published", n: published.length },
    { key: "drafts", label: "Drafts", n: drafts.length },
  ];

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-8 lg:py-12">
      <header className="ed-masthead flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="ed-kicker">Write for Authority</p>
          <h1 className="mt-2 font-serif text-[2.5rem] leading-[1.05] sm:text-[3rem]">My articles</h1>
          <p className="mt-2 max-w-[56ch] text-mute">Published articles are free for everyone to read, signed in or not.</p>
        </div>
        <Link href="/dashboard/articles/new" className="btn !rounded-full">
          <span aria-hidden="true" className="mr-1.5 text-lg leading-none">
            +
          </span>
          Write an article
        </Link>
      </header>

      <StatRow>
        <StatCard label="Published" value={published.length} hint="Live for everyone" />
        <StatCard label="Drafts" value={drafts.length} hint="Only you can see these" />
        <StatCard label="Comments" value={comments} hint="On your published pieces" feature />
      </StatRow>

      {all.length === 0 ? (
        <div className="ed-card px-6 py-14 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gold-pale text-tika">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
            </svg>
          </span>
          <p className="mt-4 font-serif text-[1.5rem]">You haven&apos;t written anything yet</p>
          <p className="mx-auto mt-1 max-w-sm text-mute">Share what you know with Authority&apos;s readers. Start with a draft; publish when it&apos;s ready.</p>
          <Link href="/dashboard/articles/new" className="btn mt-6 !rounded-full">
            Write your first article
          </Link>
        </div>
      ) : (
        <section aria-label="Your articles">
          <nav aria-label="Filter articles" className="inline-grid grid-cols-3 gap-1 rounded-full bg-gold-pale p-1">
            {tabs.map((t) => (
              <Link
                key={t.key}
                href={t.key === "all" ? "/dashboard/articles" : `/dashboard/articles?tab=${t.key}`}
                aria-current={tab === t.key ? "page" : undefined}
                className={`flex min-h-9 items-center justify-center gap-1.5 rounded-full px-4 text-sm transition-colors ${tab === t.key ? "bg-paper font-medium text-ink shadow-sm" : "text-mute hover:text-ink"}`}
              >
                {t.label} <span className="text-mute tabular-nums">{t.n}</span>
              </Link>
            ))}
          </nav>

          {list.length === 0 ? (
            <p className="ed-card mt-5 p-6 text-center text-mute">{tab === "drafts" ? "No drafts." : "Nothing published yet."}</p>
          ) : (
            <ul className="mt-5 space-y-3">
              {list.map((a) => {
                const live = a.status === "PUBLISHED";
                return (
                  <li key={a.id} className="ed-card ed-lift flex gap-4 p-3 sm:p-4">
                    <Link href={`/dashboard/articles/${a.id}`} className="hidden shrink-0 sm:block" tabIndex={-1} aria-hidden="true">
                      <FieldArt slug={a.field.slug} name={a.field.name} size="sm" className="h-28 w-28 rounded-lg" />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
                        <span className={`rounded-full px-2 py-0.5 text-[0.75rem] font-medium ${live ? "bg-[#2e9e5b]/12 text-[#1f7a43]" : "bg-gold-pale text-mute"}`}>
                          {live ? "Published" : "Draft"}
                        </span>
                        <FieldTag slug={a.field.slug} name={a.field.name} />
                        <span className="text-mute tabular-nums">{readMinutes(a.body)} min read</span>
                      </div>
                      <h2 className="mt-2 font-serif text-[1.375rem] leading-snug">
                        <Link href={`/dashboard/articles/${a.id}`} className="ed-title-link">
                          {a.title}
                        </Link>
                      </h2>
                      <p className="mt-1 line-clamp-2 text-[0.9375rem] text-mute">{a.excerpt}</p>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                        <p className="text-[0.8125rem] text-mute">
                          {live ? `Published ${formatDate(a.publishedAt)}` : `Edited ${formatDate(a.updatedAt)}`}
                          {live && (
                            <>
                              {" "}
                              · {a._count.comments} comment{a._count.comments === 1 ? "" : "s"}
                            </>
                          )}
                        </p>
                        <div className="-mr-1 flex items-center gap-0.5">
                          <IconLink href={`/articles/${a.slug}`} label={live ? "View" : "Preview"} d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
                          <IconLink href={`/dashboard/articles/${a.id}`} label="Edit" d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
                          <DeleteMyArticleButton id={a.id} title={a.title} className="grid h-9 min-w-9 place-items-center rounded-full px-2 text-[0.8125rem] text-error hover:bg-gold-pale" />
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
