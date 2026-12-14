import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { publishedWhere } from "@/lib/queries";
import { siteUrl } from "@/lib/site-url";

// Rebuilt at most once an hour, so newly published articles show up without a deploy.
export const revalidate = 3600;

const publicPages: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/fields", priority: 0.9, changeFrequency: "daily" },
  { path: "/membership", priority: 0.8, changeFrequency: "monthly" },
  { path: "/about", priority: 0.7, changeFrequency: "monthly" },
  { path: "/platform", priority: 0.7, changeFrequency: "monthly" },
  { path: "/founder-circle", priority: 0.6, changeFrequency: "monthly" },
  { path: "/faq", priority: 0.5, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const pages: MetadataRoute.Sitemap = publicPages.map((p) => ({
    url: `${base}${p.path}`,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));

  // Articles are free to read signed out, so each published one gets its own entry.
  // If the database is unreachable the sitemap still serves the fixed pages.
  try {
    const articles = await db.article.findMany({
      where: publishedWhere(),
      orderBy: { publishedAt: "desc" },
      select: { slug: true, updatedAt: true },
    });
    const fields = await db.field.findMany({ where: { articles: { some: publishedWhere() } }, select: { slug: true } });
    for (const f of fields) pages.push({ url: `${base}/fields/${f.slug}`, changeFrequency: "daily", priority: 0.8 });
    for (const a of articles) {
      pages.push({ url: `${base}/articles/${a.slug}`, lastModified: a.updatedAt, changeFrequency: "monthly", priority: 0.6 });
    }
  } catch (err) {
    console.error("sitemap: could not load articles", err);
  }

  return pages;
}
