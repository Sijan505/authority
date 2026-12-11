/** Rules for photos in articles, shared by the admin form (browser) and saveArticle (server). */

export const ARTICLE_PHOTO_MAX = 8;
export const ARTICLE_PHOTO_MAX_BYTES = 5 * 1024 * 1024; // per photo, as picked
export const ARTICLE_PHOTO_WIDTH = 1600; // stored width at most; smaller photos are not enlarged
export const ARTICLE_PHOTO_SMALL_WIDTH = 800; // second copy for phones
/** All photos sent in one save, after the browser shrinks them; under the 4 MB server-action limit. */
export const ARTICLE_PHOTO_UPLOAD_BUDGET = 3.4 * 1024 * 1024;
export const ARTICLE_PHOTO_TEXT_MAX = 300; // caption and alt text

export const ARTICLE_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const ARTICLE_PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;
export const ARTICLE_PHOTO_ACCEPT = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

const MB = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;

/** Why a picked file can't be used, or null if it can. Checks the name's extension, the type and the size. */
export function checkPhotoFile(f: { name: string; type: string; size: number }): string | null {
  const ext = f.name.toLowerCase().split(".").pop() ?? "";
  const extOk = f.name.includes(".") && (ARTICLE_PHOTO_EXTENSIONS as readonly string[]).includes(ext);
  if (!extOk || !(ARTICLE_PHOTO_TYPES as readonly string[]).includes(f.type))
    return `"${f.name}" is not a JPG, PNG or WebP photo.`;
  if (f.size > ARTICLE_PHOTO_MAX_BYTES) return `"${f.name}" is larger than ${MB(ARTICLE_PHOTO_MAX_BYTES)}.`;
  if (f.size === 0) return `"${f.name}" is empty.`;
  return null;
}

/** One photo in the order it is shown. `id` is a saved photo; `upload` names the form field holding a new file. */
export type PhotoMeta = { id?: string; upload?: string; caption: string; alt: string; cover: boolean };

/** Reads the form's photo list, or returns an error message. */
export function parsePhotoMeta(raw: unknown): PhotoMeta[] | string {
  if (raw === null || raw === undefined || raw === "") return [];
  let list: unknown;
  try {
    list = JSON.parse(String(raw));
  } catch {
    return "The photo list could not be read. Please try again.";
  }
  if (!Array.isArray(list)) return "The photo list could not be read. Please try again.";
  if (list.length > ARTICLE_PHOTO_MAX) return `Add at most ${ARTICLE_PHOTO_MAX} photos.`;

  const out: PhotoMeta[] = [];
  for (const [i, item] of list.entries()) {
    const o = (item ?? {}) as Record<string, unknown>;
    const id = typeof o.id === "string" && o.id ? o.id : undefined;
    const upload = typeof o.upload === "string" && /^photo-\d{1,2}$/.test(o.upload) ? o.upload : undefined;
    if (!id && !upload) return `Photo ${i + 1} has no file.`;
    const caption = typeof o.caption === "string" ? o.caption.trim() : "";
    const alt = typeof o.alt === "string" ? o.alt.trim() : "";
    if (!alt) return `Photo ${i + 1} needs alt text (a short description for people who can't see it).`;
    if (alt.length > ARTICLE_PHOTO_TEXT_MAX || caption.length > ARTICLE_PHOTO_TEXT_MAX)
      return `Photo ${i + 1}: keep the caption and alt text under ${ARTICLE_PHOTO_TEXT_MAX} characters.`;
    out.push({ id, upload, caption, alt, cover: o.cover === true });
  }
  return out;
}

/** The cover is the photo marked as cover, or else the first one. */
export function coverIndex(list: { cover: boolean }[]): number {
  const i = list.findIndex((p) => p.cover);
  return i === -1 ? 0 : i;
}

/** The URL of a stored article photo; `small` is the 800 px copy. */
export function articlePhotoUrl(id: string, small = false) {
  return `/api/article-photo/${id}${small ? "?size=small" : ""}`;
}
