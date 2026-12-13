import { copy } from "@/content/copy";
import { postPhotoUrl } from "@/lib/comment-photos";

/** A forum post's photo, small in the feed; tap for full size. Served from our own API, so next/image doesn't apply. */
export function PostPhoto({ photo, author }: { photo: { id: string; width: number; height: number }; author: string | null }) {
  return (
    <a href={postPhotoUrl(photo.id)} target="_blank" rel="noopener" className="mt-2 block w-fit">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={postPhotoUrl(photo.id, true)}
        alt={copy.comments.postPhotoAlt(author ?? "")}
        width={photo.width}
        height={photo.height}
        loading="lazy"
        className="h-auto max-h-96 w-auto max-w-full rounded-2xl border border-line object-contain"
      />
    </a>
  );
}
