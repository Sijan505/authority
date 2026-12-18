"use server";

import { sendGroupMessage, sendMessage } from "@/app/actions/social";
import { copy } from "@/content/copy";
import { db } from "@/lib/db";
import { publishedWhere } from "@/lib/queries";
import { siteUrl } from "@/lib/site-url";
import type { ActionState } from "@/lib/validation";

const MAX_TO = 10;
const ID = /^[a-z0-9]{10,40}$/i;

/**
 * Share sheet → "Send to N": the article's title and link as a message to each member picked
 * and, if picked, to the members' room. Each send goes through the normal message actions, so the
 * same rules apply (connected members only, blocks, rate limits).
 */
export async function shareArticle(input: { slug: string; to: string[]; room: boolean }): Promise<ActionState & { sent?: number }> {
  const slug = typeof input?.slug === "string" ? input.slug : "";
  const to = Array.isArray(input?.to) ? [...new Set(input.to.filter((x) => typeof x === "string" && ID.test(x)))].slice(0, MAX_TO) : [];
  if (!/^[a-z0-9-]{1,120}$/.test(slug) || (!to.length && !input?.room)) return { message: copy.errors.generic };
  const article = await db.article.findFirst({ where: { slug, ...publishedWhere() }, select: { title: true, slug: true } });
  if (!article) return { message: copy.errors.generic };
  const body = `${article.title}\n${siteUrl()}/articles/${article.slug}`;

  let sent = 0;
  let failure: string | undefined;
  for (const id of to) {
    const fd = new FormData();
    fd.set("to", id);
    fd.set("body", body);
    const r = await sendMessage({}, fd);
    if (r.ok) sent++;
    else failure ??= r.message;
  }
  if (input.room) {
    const fd = new FormData();
    fd.set("body", body);
    const r = await sendGroupMessage({}, fd);
    if (r.ok) sent++;
    else failure ??= r.message;
  }
  return sent ? { ok: true, sent } : { message: failure ?? copy.errors.generic };
}
