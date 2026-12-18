// The Articles filter, saved on this device in a cookie so the list opens already filtered:
// the fields picked (slugs) and whether to show only those. Set by app/actions/article-filter.ts.
export const ARTICLE_FILTER_COOKIE = "authority-articles";
export const ARTICLE_FILTER_MAX_AGE = 60 * 60 * 24 * 365;

export type ArticleFilter = { fields: string[]; only: boolean };

const SLUG = /^[a-z0-9-]{1,40}$/;

/** "1|fashion,hospitality" → { only: true, fields: ["fashion", "hospitality"] }. Anything odd is dropped. */
export function parseArticleFilter(raw: string | undefined | null): ArticleFilter {
  if (!raw) return { fields: [], only: false };
  const [flag, list = ""] = raw.split("|");
  const fields = [...new Set(list.split(",").filter((s) => SLUG.test(s)))].slice(0, 20);
  return { fields, only: flag === "1" && fields.length > 0 };
}

export function formatArticleFilter(f: ArticleFilter) {
  return `${f.only ? "1" : "0"}|${f.fields.filter((s) => SLUG.test(s)).slice(0, 20).join(",")}`;
}

