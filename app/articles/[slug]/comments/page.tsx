import Link from "next/link";
import { notFound } from "next/navigation";
import { CoverPhoto } from "@/components/ArticleCard";
import { Avatar } from "@/components/Avatar";
import { chatAgo } from "@/components/chat";
import { CommentComposer } from "@/components/CommentComposer";
import { BlockButton, ReportButton } from "@/components/community";
import { FieldArt } from "@/components/editorial";
import { copy } from "@/content/copy";
import { canUsePro, getViewer, hiddenUserIds } from "@/lib/access";
import { commentPhotoUrl } from "@/lib/comment-photos";
import { db } from "@/lib/db";
import { readMinutes } from "@/lib/editorial";
import { photoUrl } from "@/lib/photo";
import { publishedWhere } from "@/lib/queries";
import "@/components/article-filter.css";

export async function generateMetadata({ params }: PageProps<"/articles/[slug]/comments">) {
  const { slug } = await params;
  const a = await db.article.findFirst({ where: { slug, ...publishedWhere() }, select: { title: true } });
  return { title: a ? `${copy.comments.heading} · ${a.title}` : copy.comments.heading };
}

/**
 * An article's comments on their own screen: the article at the top, the comments, and a
 * composer at the foot with quick emoji. Members in the article's field read and post, as before.
 */
export default async function CommentsPage({ params }: PageProps<"/articles/[slug]/comments">) {
  const { slug } = await params;
  const viewer = await getViewer();
  const article = await db.article.findFirst({
    where: { slug, ...publishedWhere() },
    select: {
      id: true,
      slug: true,
      title: true,
      body: true,
      authorName: true,
      fieldId: true,
      field: { select: { slug: true, name: true } },
      photos: { where: { isCover: true }, take: 1, select: { id: true } },
      _count: { select: { comments: true } },
    },
  });
  if (!article) notFound();
  const t = copy.comments;
  const allowed = !!viewer && canUsePro(viewer, article.fieldId);

  const hidden = allowed ? await hiddenUserIds(viewer.user.id) : [];
  const comments = allowed
    ? await db.comment.findMany({
        where: { articleId: article.id, userId: { notIn: hidden } },
        orderBy: { createdAt: "asc" },
        take: 200,
        include: { user: { select: { id: true, name: true, image: true, photoUpdatedAt: true } }, photo: { select: { id: true, width: true, height: true } } },
      })
    : [];

  return (
    <main className="flex min-h-[100dvh] flex-col">
      <div className="af-bar">
        <Link href={`/articles/${article.slug}`} aria-label={t.back} className="af-nav text-[1.25rem] leading-none">
          ‹
        </Link>
        <h1 className="font-serif text-[1.0625rem]">{t.heading}</h1>
        <span className="text-[0.71875rem] text-mute tabular-nums">{allowed ? comments.length : article._count.comments}</span>
      </div>

      <div className="mx-auto w-full max-w-xl flex-1">
        <Link href={`/articles/${article.slug}`} className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          {article.photos[0] ? (
            <CoverPhoto id={article.photos[0].id} sizes="52px" className="h-[52px] w-[52px] shrink-0 rounded-xl" />
          ) : (
            <FieldArt slug={article.field.slug} name={article.field.name} size="sm" className="h-[52px] w-[52px] shrink-0 rounded-xl" />
          )}
          <span className="min-w-0">
            <span className="line-clamp-2 font-serif text-[0.9375rem] leading-tight">{article.title}</span>
            <span className="mt-0.5 block truncate text-[0.71875rem] text-mute">
              {article.authorName} · {article.field.name} · {copy.editorial.readTime(readMinutes(article.body))}
            </span>
          </span>
        </Link>

        {!allowed ? (
          <p className="px-4 py-6 text-[0.9375rem]">
            {t.proOnly}{" "}
            <Link href="/dashboard/membership" className="link">
              {copy.dashboard.upgradeCta}
            </Link>
          </p>
        ) : comments.length === 0 ? (
          <p className="px-4 py-8 text-center text-[0.875rem] text-mute">{t.empty}</p>
        ) : (
          <ul className="flex flex-col gap-3.5 px-4 py-3.5">
            {comments.map((c) => (
              <li key={c.id} className="flex items-start gap-2.5">
                <Avatar name={c.user.name} image={photoUrl(c.user)} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="text-[0.84375rem] leading-snug whitespace-pre-line">
                    <b className="mr-1 font-semibold">{c.user.name}</b>
                    {c.removedAt ? <span className="text-mute italic">{t.removed}</span> : c.body}
                  </p>
                  {!c.removedAt && c.photo && (
                    <a href={commentPhotoUrl(c.photo.id)} target="_blank" rel="noopener" className="mt-2 block w-fit">
                      {/* Served from our own API, so next/image doesn't apply. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={commentPhotoUrl(c.photo.id, true)}
                        alt={t.photoAlt(c.user.name ?? "")}
                        width={c.photo.width}
                        height={c.photo.height}
                        loading="lazy"
                        className="h-auto max-h-72 w-auto max-w-full rounded-xl border border-line object-contain"
                      />
                    </a>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 text-[0.71875rem] font-semibold text-mute">
                    <time dateTime={c.createdAt.toISOString()}>{chatAgo(c.createdAt)}</time>
                    {!c.removedAt && c.user.id !== viewer.user.id && (
                      <>
                        <ReportButton targetType="comment" targetId={c.id} />
                        <BlockButton userId={c.user.id} />
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {allowed && <CommentComposer articleId={article.id} />}
    </main>
  );
}
