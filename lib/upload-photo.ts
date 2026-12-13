import "server-only";
import { copy } from "@/content/copy";
import { processArticlePhoto } from "@/lib/article-photos-server";
import { COMMENT_PHOTO_MAX_BYTES } from "@/lib/comment-photos";

/**
 * The optional "photo" from a comment, post or message form (already shrunk on the phone),
 * re-encoded as JPEG with no EXIF or GPS. Null when none was attached; { error } if unusable.
 */
export async function readPhoto(formData: FormData) {
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > COMMENT_PHOTO_MAX_BYTES) return { error: copy.comments.photoTooBig };
  const processed = await processArticlePhoto(new Uint8Array(await file.arrayBuffer()), "The photo");
  return typeof processed === "string" ? { error: copy.comments.photoType } : processed;
}
