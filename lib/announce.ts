import "server-only";
import { copy } from "@/content/copy";
import { hiddenUserIds } from "@/lib/access";
import { db } from "@/lib/db";
import { notifyMany } from "@/lib/notify";
import { activeMemberWhere } from "@/lib/social";

// Who hears about new things members can read: every active member except whoever made it and
// anyone they blocked or who blocked them. Sending happens after the response (lib/notify.ts notifyMany).

const t = copy.social.notice;

/** Members to tell, minus the author and people blocked either way. `fieldId` limits it to one field. */
async function audience(authorId: string | null, fieldId?: string) {
  const hidden = authorId ? await hiddenUserIds(authorId) : [];
  const members = await db.user.findMany({
    where: { ...activeMemberWhere(), ...(fieldId ? { fieldId } : {}), id: { notIn: [...(authorId ? [authorId] : []), ...hidden] } },
    select: { id: true },
  });
  return members.map((m) => m.id);
}

/** An article has just been published for the first time. */
export async function announceArticle(articleId: string) {
  const a = await db.article.findUnique({ where: { id: articleId }, select: { title: true, slug: true, authorId: true, status: true, field: { select: { name: true } } } });
  if (!a || a.status !== "PUBLISHED") return;
  notifyMany(await audience(a.authorId), { type: "article.new", ...t.article(a.title, a.field?.name ?? null), link: `/articles/${a.slug}`, actorId: a.authorId });
}

/** A new forum post (members of its field hear), or a reply (the post's author hears). */
export async function announceForumPost(post: { userId: string; userName: string; fieldId: string; parentId: string | null }) {
  if (post.parentId) {
    const parent = await db.discussionPost.findUnique({ where: { id: post.parentId }, select: { userId: true } });
    if (parent && parent.userId !== post.userId && !(await hiddenUserIds(post.userId)).includes(parent.userId)) {
      notifyMany([parent.userId], { type: "forum.reply", ...t.forumReply(post.userName), link: "/app/forum", actorId: post.userId });
    }
    return;
  }
  const field = await db.field.findUnique({ where: { id: post.fieldId }, select: { name: true } });
  if (!field) return;
  notifyMany(await audience(post.userId, post.fieldId), { type: "forum.new", ...t.forumPost(post.userName, field.name), link: "/app/forum", actorId: post.userId });
}

/** An Exchange post has just gone live: members of its field hear. */
export async function announceExchangePost(post: { id: string; userId: string; fieldId: string; title: string }) {
  const field = await db.field.findUnique({ where: { id: post.fieldId }, select: { name: true } });
  if (!field) return;
  notifyMany(await audience(post.userId, post.fieldId), { type: "exchange.live", ...t.exchangeLive(post.title, field.name), link: `/app/exchange#post-${post.id}`, actorId: post.userId });
}
