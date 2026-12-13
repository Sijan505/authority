import { copy } from "@/content/copy";
import { messagePhotoUrl } from "@/lib/comment-photos";

/** A photo in a chat bubble's place: small in the thread, tap for full size. Served from our own API, so next/image doesn't apply. */
export function MessagePhoto({
  kind,
  photo,
  from,
  mine,
}: {
  kind: "dm" | "group";
  photo: { id: string; width: number; height: number };
  from: string | null;
  mine: boolean;
}) {
  return (
    <a href={messagePhotoUrl(kind, photo.id)} target="_blank" rel="noopener" className={`block w-fit ${mine ? "ml-auto" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={messagePhotoUrl(kind, photo.id, true)}
        alt={copy.social.photoAlt(from ?? "")}
        width={photo.width}
        height={photo.height}
        loading="lazy"
        className="h-auto max-h-72 w-auto max-w-full rounded-2xl border border-line object-cover"
      />
    </a>
  );
}
