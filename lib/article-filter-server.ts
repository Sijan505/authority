import "server-only";
import { cookies } from "next/headers";
import type { FilterField } from "@/components/ArticleFilter";
import { fieldConfigs } from "@/content/fields";
import { ARTICLE_FILTER_COOKIE, parseArticleFilter } from "@/lib/article-filter";
import { db } from "@/lib/db";
import { publishedWhere } from "@/lib/queries";

/** The saved filter on this device, keeping only fields that exist. */
export async function readArticleFilter(known: string[]) {
  const f = parseArticleFilter((await cookies()).get(ARTICLE_FILTER_COOKIE)?.value);
  const fields = f.fields.filter((s) => known.includes(s));
  return { fields, only: f.only && fields.length > 0 };
}

/**
 * Every field with how many published articles it has, a one-line description and a mark:
 * its initial, or two letters when an earlier field already has that initial (Fashion F, Food Fo).
 */
export async function filterFields(): Promise<{ fields: (FilterField & { id: string })[]; total: number }> {
  const rows = await db.field.findMany({
    orderBy: { position: "asc" },
    select: { id: true, slug: true, name: true, _count: { select: { articles: { where: publishedWhere() } } } },
  });
  const used = new Set<string>();
  const fields = rows.map((r) => {
    const one = r.name.charAt(0).toUpperCase();
    const mark = used.has(one) ? one + r.name.charAt(1).toLowerCase() : one;
    used.add(one);
    return { id: r.id, slug: r.slug, name: r.name, count: r._count.articles, hint: fieldConfigs.find((c) => c.slug === r.slug)?.heroText ?? "", mark };
  });
  return { fields, total: fields.reduce((n, f) => n + f.count, 0) };
}
