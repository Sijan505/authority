import "server-only";
import { db } from "@/lib/db";

/** Article fields for lists and cards. Leaves out `body`, which only the article page loads. */
export const articleSummarySelect = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  authorName: true,
  publishedAt: true,
  fieldId: true,
  tags: true,
  field: { select: { slug: true, name: true } },
  // The cover photo, if the article has photos.
  photos: { where: { isCover: true }, take: 1, select: { id: true } },
} as const;

export const publishedWhere = () => ({ status: "PUBLISHED" as const, publishedAt: { lte: new Date() } });

export function listFields() {
  return db.field.findMany({ orderBy: { position: "asc" } });
}

/** Offers that are switched on and inside their validity window. */
/** Live offers in one field, or in every field when fieldId is left out (admins). */
export function liveOffersWhere(fieldId?: string) {
  const now = new Date();
  return {
    ...(fieldId ? { fieldId } : {}),
    active: true,
    AND: [
      { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
      { OR: [{ validUntil: null }, { validUntil: { gte: now } }] },
    ],
  };
}
