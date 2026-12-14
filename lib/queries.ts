import "server-only";
import { db } from "@/lib/db";
import { parseContact } from "@/lib/validation";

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

/**
 * The field a member reads first in the app: their account's field, or else the field they chose
 * when they registered their interest on the website (matched by their email or WhatsApp).
 * Null for anyone with neither, such as admins.
 */
export async function memberField(user: { fieldId: string | null; email: string; contact: string | null }) {
  if (user.fieldId) return db.field.findUnique({ where: { id: user.fieldId }, select: { slug: true, name: true } });
  const contacts = [user.email.toLowerCase(), user.contact ? parseContact(user.contact)?.normalized : null].filter((c): c is string => !!c);
  const inquiry = await db.inquiry.findFirst({
    where: { contact: { in: contacts }, field: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { field: true },
  });
  if (!inquiry?.field) return null;
  return db.field.findFirst({ where: { name: { equals: inquiry.field, mode: "insensitive" } }, select: { slug: true, name: true } });
}
