import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FieldTag, formatDate } from "@/components/ArticleCard";
import { ArticleShare } from "@/components/ArticleShare";
import { Avatar } from "@/components/Avatar";
import { chatAgo } from "@/components/chat";
import { FieldTheme } from "@/components/FieldTheme";
import { copy } from "@/content/copy";
import { canUsePro, getViewer, hiddenUserIds, type Viewer } from "@/lib/access";
import { articlePhotoUrl } from "@/lib/article-photos";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { siteUrl } from "@/lib/site-url";
import { articleSummarySelect, publishedWhere } from "@/lib/queries";

async function findArticle(slug: string, viewer: Viewer | null) {
  return db.article.findFirst({
    // Admins can preview any draft and authors their own; everyone else sees published articles only.
    where: viewer?.isAdmin
      ? { slug }
      : viewer
        ? { slug, OR: [publishedWhere(), { authorId: viewer.user.id }] }
        : { slug, ...publishedWhere() },
    select: articleSummarySelect,
  });
}

export async function generateMetadata({ params }: PageProps<"/articles/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const article = await db.article.findFirst({ where: { slug, ...publishedWhere() }, select: { title: true, excerpt: true } });
  return article ? { title: article.title, description: article.excerpt } : {};
}

export default async function ArticlePage({ params }: PageProps<"/articles/[slug]">) {
  const { slug } = await params;
  const viewer = await getViewer();
  const article = await findArticle(slug, viewer);
  if (!article) notFound();

  const pro = canUsePro(viewer, article.fieldId);
  const t = copy.articles;

  // Every article is free to read, signed in or not.
  const { body, photos } = await db.article.findUniqueOrThrow({
    where: { id: article.id },
    select: {
      body: true,
      photos: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, caption: true, alt: true, isCover: true, width: true, height: true },
      },
    },
  });
  const cover = photos.find((p) => p.isCover) ?? photos[0];
  const gallery = photos.filter((p) => p !== cover);

  const url = `${siteUrl()}/articles/${article.slug}`;
  // Share to members (Messages) is for members and admins; Share to Forum for members with a forum.
  const canMessage = !!viewer && (viewer.isAdmin || viewer.plan === "PRO");
  const canForum = !!viewer && viewer.plan === "PRO" && viewer.onboarded && (viewer.staff || !!viewer.user.fieldId);

  return (
    <FieldTheme slug={article.field.slug}>
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6 md:py-16">
        <nav aria-label={copy.fields.breadcrumb} className="mb-6 text-sm text-mute">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <li>
              <Link href="/fields" className="hover:text-ink hover:underline">
                {copy.fields.heading}
              </Link>
            </li>
            <li aria-hidden="true">›</li>
            <li>
              <Link href={`/fields/${article.field.slug}`} className="hover:text-ink hover:underline">
                {article.field.name}
              </Link>
            </li>
            <li aria-hidden="true">›</li>
            <li aria-current="page" className="min-w-0 truncate text-ink">
              {article.title}
            </li>
          </ol>
        </nav>
        <FieldTag slug={article.field.slug} name={article.field.name} />
        <h1 className="mt-4 text-4xl leading-tight font-medium text-brown md:text-5xl">{article.title}</h1>
        <p className="mt-4 text-ink/90">
          {t.by} {article.authorName}
          {article.publishedAt && (
            <>
              {" · "}
              <time dateTime={article.publishedAt.toISOString()}>{formatDate(article.publishedAt)}</time>
            </>
          )}
        </p>
        <div className="mt-6 h-px" style={{ background: "var(--accent)" }} role="presentation" />

        {cover && (
          <figure className="mt-8">
            <ArticlePhoto photo={cover} sizes="(min-width: 704px) 672px, calc(100vw - 32px)" priority />
            {cover.caption && <figcaption className="mt-2 text-sm text-mute">{cover.caption}</figcaption>}
          </figure>
        )}

        <p className="mt-8 text-xl leading-relaxed italic">{article.excerpt}</p>

        <div className="mt-6 space-y-5 text-lg leading-relaxed">
          {body.split(/\n\s*\n/).map((para, i) => (
            <p key={i} className="whitespace-pre-line">
              {para}
            </p>
          ))}
        </div>

        {gallery.length > 0 && (
          <ul className="mt-10 grid gap-6 sm:grid-cols-2" aria-label="Photos">
            {gallery.map((p) => (
              <li key={p.id}>
                <figure>
                  <ArticlePhoto photo={p} sizes="(min-width: 704px) 324px, (min-width: 640px) 50vw, calc(100vw - 32px)" />
                  {p.caption && <figcaption className="mt-2 text-sm text-mute">{p.caption}</figcaption>}
                </figure>
              </li>
            ))}
          </ul>
        )}

        {article.tags.length > 0 && (
          <ul className="mt-8 flex flex-wrap gap-2 text-sm">
            {article.tags.map((tag) => (
              <li key={tag} className="rounded bg-[var(--tint)] px-2 py-0.5 text-brown">
                {tag}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-10 border-t border-gold/30 pt-6">
          <ArticleShare url={url} title={article.title} slug={article.slug} canMessage={canMessage} canForum={canForum} />
        </div>

        <section aria-labelledby="comments-h" className="mt-10 border-t border-gold/30 pt-8">
          <h2 id="comments-h" className="font-serif text-[1.5rem] text-brown">
            {copy.comments.heading}
          </h2>
          {pro && viewer ? (
            <CommentsPreview articleId={article.id} slug={article.slug} viewer={viewer} />
          ) : (
            <p className="mt-3">
              {copy.comments.proOnly}{" "}
              <Link href="/dashboard/membership" className="link">
                {copy.dashboard.upgradeCta}
              </Link>
            </p>
          )}
        </section>
      </main>
    </FieldTheme>
  );
}

/** A stored article photo: the 800 px copy on small screens, the 1600 px one on large; lazy unless it is the cover. */
function ArticlePhoto({
  photo,
  sizes,
  priority,
}: {
  photo: { id: string; alt: string; width: number; height: number };
  sizes: string;
  priority?: boolean;
}) {
  const small = articlePhotoUrl(photo.id, true);
  const large = articlePhotoUrl(photo.id);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={large}
      srcSet={photo.width > 800 ? `${small} 800w, ${large} ${photo.width}w` : undefined}
      sizes={photo.width > 800 ? sizes : undefined}
      width={photo.width}
      height={photo.height}
      alt={photo.alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      className="h-auto w-full rounded border border-line bg-paper"
    />
  );
}

/** The two newest comments and a link to the comments screen (app/articles/[slug]/comments). */
async function CommentsPreview({ articleId, slug, viewer }: { articleId: string; slug: string; viewer: Viewer }) {
  const hidden = await hiddenUserIds(viewer.user.id);
  const where = { articleId, userId: { notIn: hidden }, removedAt: null };
  const [count, latest] = await Promise.all([
    db.comment.count({ where }),
    db.comment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 2,
      select: { id: true, body: true, createdAt: true, photo: { select: { id: true } }, user: { select: { id: true, name: true, image: true, photoUpdatedAt: true } } },
    }),
  ]);
  return (
    <>
      {latest.length > 0 && (
        <ul className="mt-4 flex flex-col gap-3.5">
          {latest.reverse().map((c) => (
            <li key={c.id} className="flex items-start gap-2.5">
              <Avatar name={c.user.name} image={photoUrl(c.user)} size={34} />
              <p className="min-w-0 flex-1 text-[0.9375rem] leading-snug">
                <b className="mr-1 font-semibold">{c.user.name}</b>
                <span>{c.body || copy.comments.photoOnly}</span>
                <span className="mt-0.5 block text-[0.75rem] text-mute">{chatAgo(c.createdAt)}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
      <Link href={`/articles/${slug}/comments`} className="mt-4 flex h-12 items-center justify-between rounded-xl border border-line bg-paper px-4 text-[0.9375rem] font-semibold">
        {copy.comments.viewAll(count)}
        <span className="text-mute" aria-hidden="true">
          ›
        </span>
      </Link>
    </>
  );
}
