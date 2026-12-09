import "server-only";
import type { Viewer } from "@/lib/access";
import { db } from "@/lib/db";
import { articleSummarySelect, publishedWhere } from "@/lib/queries";

// Data for the editorial dashboard (/dashboard) and the app home (/app): article cards with
// read time, the three stat cards and the faculty comments panel.

const WORDS_PER_MINUTE = 220;

/** Minutes to read a body of text, at least 1. */
export function readMinutes(body: string) {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

export type EditorialArticle = Awaited<ReturnType<typeof latestArticles>>[number];

/** Latest published articles, optionally in one field or matching a search, each with its read time. */
export async function latestArticles({ fieldId, take, q }: { fieldId?: string; take: number; q?: string }) {
  const search = q
    ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { excerpt: { contains: q, mode: "insensitive" as const } }, { authorName: { contains: q, mode: "insensitive" as const } }] }
    : {};
  const rows = await db.article.findMany({
    where: { ...publishedWhere(), ...(fieldId ? { fieldId } : {}), ...search },
    orderBy: { publishedAt: "desc" },
    take,
    select: { ...articleSummarySelect, body: true },
  });
  return rows.map(({ body, ...a }) => ({ ...a, minutes: readMinutes(body) }));
}

/**
 * "Faculty" are the people who write for Authority: admins and anyone who has published an
 * article. Their comments on articles appear in the faculty panel.
 */
const facultyWhere = {
  OR: [{ role: "ADMIN" as const }, { articles: { some: { status: "PUBLISHED" as const } } }],
};

export type FacultyComment = Awaited<ReturnType<typeof facultyComments>>[number];

export function facultyComments({ fieldId, take }: { fieldId?: string; take: number }) {
  return db.comment.findMany({
    where: {
      removedAt: null,
      user: { ...facultyWhere, status: { not: "SUSPENDED" } },
      article: { ...publishedWhere(), ...(fieldId ? { fieldId } : {}) },
    },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      body: true,
      createdAt: true,
      user: { select: { name: true } },
      article: { select: { slug: true, title: true, field: { select: { slug: true, name: true } } } },
    },
  });
}

const MONTH_MS = 30 * 86_400_000;

/** The three stat cards: new this month, the viewer's own published articles, and their plan. */
export async function viewerStats(viewer: Viewer, fieldId?: string) {
  const [newThisMonth, ownArticles] = await Promise.all([
    db.article.count({
      where: { ...publishedWhere(), ...(fieldId ? { fieldId } : {}), publishedAt: { lte: new Date(), gte: new Date(Date.now() - MONTH_MS) } },
    }),
    db.article.count({ where: { authorId: viewer.user.id, status: "PUBLISHED" } }),
  ]);
  return { newThisMonth, ownArticles };
}
