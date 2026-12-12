import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { setArticleStatus } from "@/app/actions/admin";
import { formatDate } from "@/components/ArticleCard";
import { requireAdmin } from "@/lib/access";
import { articlePhotoUrl } from "@/lib/article-photos";
import { db } from "@/lib/db";
import { listFields } from "@/lib/queries";
import { DeleteArticleButton } from "../forms";

const views = [
  { value: "", label: "All articles", note: "Everything, newest edits first" },
  { value: "published", label: "Published", note: "Live on the website" },
  { value: "draft", label: "Drafts", note: "Not visible to readers" },
  { value: "contributor", label: "By contributors", note: "Written by members" },
] as const;
type View = (typeof views)[number]["value"];

const viewWhere: Record<View, Prisma.ArticleWhereInput> = {
  "": {},
  published: { status: "PUBLISHED" },
  draft: { status: "DRAFT" },
  contributor: { authorId: { not: null } },
};

export default async function AdminArticles({ searchParams }: PageProps<"/admin/articles">) {
  await requireAdmin();
  const sp = await searchParams;
  const show: View = views.some((v) => v.value === sp.show) ? (sp.show as View) : "";
  const field = typeof sp.field === "string" ? sp.field.slice(0, 40) : "";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";

  const [fields, articles, ...counts] = await Promise.all([
    listFields(),
    db.article.findMany({
      where: {
        ...viewWhere[show],
        ...(field ? { fieldId: field } : {}),
        ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { authorName: { contains: q, mode: "insensitive" } }, { tags: { has: q.toLowerCase() } }] } : {}),
      },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        status: true,
        publishedAt: true,
        updatedAt: true,
        tags: true,
        authorName: true,
        author: { select: { email: true } },
        field: { select: { name: true } },
        photos: { where: { isCover: true }, select: { id: true }, take: 1 },
        _count: { select: { comments: { where: { removedAt: null } } } },
      },
    }),
    ...views.map((v) => db.article.count({ where: viewWhere[v.value] })),
  ]);

  const href = (next: { show?: string; field?: string }) => {
    const p = new URLSearchParams();
    const s = next.show ?? show;
    const f = next.field ?? field;
    if (s) p.set("show", s);
    if (f) p.set("field", f);
    if (q) p.set("q", q);
    const str = p.toString();
    return `/admin/articles${str ? `?${str}` : ""}`;
  };
  const filtered = Boolean(show || field || q);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">Editorial</p>
          <h1 className="mt-1">Articles</h1>
          <p className="mt-1 text-mute">Stories on the website and in the app, by the Authority team and contributing members.</p>
        </div>
        <Link href="/admin/articles/new" className="btn btn-sm inline-flex gap-2">
          <svg aria-hidden viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M10 4v12M4 10h12" />
          </svg>
          New article
        </Link>
      </div>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {views.map((v, i) => (
          <li key={v.label}>
            <Link href={href({ show: v.value })} className={`card adm-tile ${show === v.value ? "adm-tile-on" : ""}`} aria-current={show === v.value ? "page" : undefined}>
              <span className="pay-eyebrow">{v.label}</span>
              <span className="mt-2 block text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums text-ink">{counts[i]}</span>
              <span className="mt-2 block text-sm text-mute">{v.note}</span>
            </Link>
          </li>
        ))}
      </ul>

      <form method="get" role="search" className="adm-toolbar mt-6">
        {show && <input type="hidden" name="show" value={show} />}
        {field && <input type="hidden" name="field" value={field} />}
        <label className="adm-search">
          <span className="sr-only">Search articles</span>
          <svg aria-hidden viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="9" cy="9" r="5.5" />
            <path d="m13.5 13.5 3 3" />
          </svg>
          <input name="q" type="search" defaultValue={q} placeholder="Title, author or tag" />
        </label>
        <button type="submit" className="btn btn-sm">
          Search
        </button>
        {filtered && (
          <Link href="/admin/articles" className="btn-ghost">
            Clear
          </Link>
        )}
      </form>

      <nav aria-label="Filter by field" className="off-chips mt-4">
        <Link href={href({ field: "" })} className={`off-chip ${field ? "" : "off-chip-on"}`} aria-current={field ? undefined : "page"}>
          All fields
        </Link>
        {fields.map((f) => (
          <Link key={f.id} href={href({ field: f.id })} className={`off-chip ${field === f.id ? "off-chip-on" : ""}`} aria-current={field === f.id ? "page" : undefined}>
            {f.name}
          </Link>
        ))}
      </nav>

      <p className="mt-5 text-sm text-mute">
        {articles.length} article{articles.length === 1 ? "" : "s"}
        {q && ` for “${q}”`}
      </p>

      {articles.length === 0 ? (
        <div className="pay-empty mt-4">
          <span aria-hidden className="pay-empty-mark">
            ✎
          </span>
          <p className="font-medium text-ink">{filtered ? "No articles match" : "No articles yet"}</p>
          <p className="text-sm text-mute">{filtered ? "Try another filter or search." : "Write the first story."}</p>
          {!filtered && (
            <Link href="/admin/articles/new" className="btn btn-sm mt-3">
              New article
            </Link>
          )}
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {articles.map((a) => {
            const published = a.status === "PUBLISHED";
            const cover = a.photos[0];
            return (
              <li key={a.id} className="card art-row">
                <Link href={`/admin/articles/${a.id}`} className="art-thumb" tabIndex={-1} aria-hidden>
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element -- served by our own route, already sized
                    <img src={articlePhotoUrl(cover.id, true)} alt="" loading="lazy" />
                  ) : (
                    <span className="art-thumb-empty">{a.title.charAt(0).toUpperCase()}</span>
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`pay-status ${published ? "pay-status-ok" : "adm-badge-mute"}`}>{published ? "Published" : "Draft"}</span>
                    <span className="pay-tag">{a.field.name}</span>
                    {a.author && <span className="pay-tag pay-tag-gold">Contributor</span>}
                  </div>
                  <Link href={`/admin/articles/${a.id}`} className="mt-2 block text-lg font-semibold leading-snug text-ink hover:text-tika">
                    {a.title}
                  </Link>
                  {a.excerpt && <p className="art-excerpt mt-1 text-sm text-mute">{a.excerpt}</p>}
                  <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-mute">
                    <span>
                      By <b className="font-medium text-ink">{a.authorName}</b>
                      {a.author && <> · {a.author.email}</>}
                    </span>
                    <span>{published ? `Published ${formatDate(a.publishedAt)}` : `Edited ${formatDate(a.updatedAt)}`}</span>
                    <span>
                      {a._count.comments} comment{a._count.comments === 1 ? "" : "s"}
                    </span>
                    {a.tags.length > 0 && <span>#{a.tags.join(" #")}</span>}
                  </p>
                </div>
                <div className="art-actions">
                  <form action={setArticleStatus}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="publish" value={published ? "0" : "1"} />
                    <button type="submit" className={published ? "adm-manage" : "btn btn-sm"}>
                      {published ? "Unpublish" : "Publish"}
                    </button>
                  </form>
                  <Link href={`/admin/articles/${a.id}`} className="adm-manage">
                    Edit
                  </Link>
                  <Link href={`/articles/${a.slug}`} className="adm-manage" target="_blank">
                    View ↗
                  </Link>
                  <DeleteArticleButton id={a.id} title={a.title} className="sh-remove" />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
