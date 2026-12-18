import Link from "next/link";
import { notFound } from "next/navigation";
import { CoverPhoto } from "@/components/ArticleCard";
import { chatAgo } from "@/components/chat";
import { CommentComposer } from "@/components/CommentComposer";
import { CommentItem, type CommentView } from "@/components/CommentItem";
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

  const me = viewer?.user.id ?? "";
  const hidden = allowed ? await hiddenUserIds(me) : [];
  const parts = {
    user: { select: { id: true, name: true, image: true, photoUpdatedAt: true } },
    photo: { select: { id: true, width: true, height: true } },
    _count: { select: { likes: true } },
    likes: { where: { userId: me }, select: { userId: true } },
  } as const;
  // Top-level comments, oldest first, each with its replies under it.
  const rows = allowed
    ? await db.comment.findMany({
        where: { articleId: article.id, parentId: null, userId: { notIn: hidden } },
        orderBy: { createdAt: "asc" },
        take: 200,
        include: { ...parts, replies: { where: { userId: { notIn: hidden } }, orderBy: { createdAt: "asc" }, take: 100, include: parts } },
      })
    : [];
  const view = (c: (typeof rows)[number] | (typeof rows)[number]["replies"][number]): CommentView => ({
    id: c.id,
    userId: c.user.id,
    name: c.user.name ?? "",
    image: photoUrl(c.user),
    body: c.body,
    removed: !!c.removedAt,
    ago: chatAgo(c.createdAt),
    at: c.createdAt.toISOString(),
    photo: c.photo ? { full: commentPhotoUrl(c.photo.id), small: commentPhotoUrl(c.photo.id, true), width: c.photo.width, height: c.photo.height } : null,
    likes: c._count.likes,
    liked: c.likes.length > 0,
    mine: c.user.id === me,
  });
  const shown = rows.reduce((n, c) => n + 1 + c.replies.length, 0);

  return (
    <main className={`flex min-h-[100dvh] flex-col ${allowed ? "cm-page" : ""}`}>
      <div className="af-bar">
        <Link href={`/articles/${article.slug}`} aria-label={t.back} className="af-nav text-[1.25rem] leading-none">
          ‹
        </Link>
        <h1 className="font-serif text-[1.0625rem]">{t.heading}</h1>
        <span className="text-[0.71875rem] text-mute tabular-nums">{allowed ? shown : article._count.comments}</span>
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
        ) : rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-[0.875rem] text-mute">{t.empty}</p>
        ) : (
          <ul className="flex flex-col gap-3.5 px-4 py-3.5">
            {rows.map((c) => (
              <li key={c.id} className="flex flex-col gap-3">
                <CommentItem c={view(c)} />
                {c.replies.map((r) => (
                  <CommentItem key={r.id} c={view(r)} reply />
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
      {allowed && <CommentComposer articleId={article.id} />}
    </main>
  );
}
