"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ARTICLE_FILTER_COOKIE, ARTICLE_FILTER_MAX_AGE, formatArticleFilter, parseArticleFilter, type ArticleFilter } from "@/lib/article-filter";
import { db } from "@/lib/db";

async function save(f: ArticleFilter) {
  // Only fields that exist.
  const known = new Set((await db.field.findMany({ select: { slug: true } })).map((x) => x.slug));
  const fields = f.fields.filter((s) => known.has(s));
  const jar = await cookies();
  if (!fields.length && !f.only) jar.delete(ARTICLE_FILTER_COOKIE);
  else jar.set(ARTICLE_FILTER_COOKIE, formatArticleFilter({ fields, only: f.only && fields.length > 0 }), { path: "/", maxAge: ARTICLE_FILTER_MAX_AGE, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
}

/** Apply filter / Show N: the ticked fields and the "Only show my fields" switch. */
export async function saveArticleFilter(formData: FormData) {
  const fields = formData.getAll("field").map(String);
  await save(parseArticleFilter(`${formData.get("only") === "on" ? "1" : "0"}|${fields.join(",")}`));
  redirect("/articles");
}

/** A chip's ✕: drop one field and keep the rest. */
export async function removeArticleField(formData: FormData) {
  const current = parseArticleFilter((await cookies()).get(ARTICLE_FILTER_COOKIE)?.value);
  const slug = String(formData.get("field") ?? "");
  await save({ fields: current.fields.filter((s) => s !== slug), only: current.only });
  redirect("/articles");
}

/** Clear all. */
export async function clearArticleFilter() {
  (await cookies()).delete(ARTICLE_FILTER_COOKIE);
  redirect("/articles");
}
