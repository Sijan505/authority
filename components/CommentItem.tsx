"use client";

import { useState, useTransition } from "react";
import { toggleCommentLike } from "@/app/actions/community";
import { Avatar } from "@/components/Avatar";
import { BlockButton, ReportButton } from "@/components/community";
import { copy } from "@/content/copy";

/** Tapping Reply tells the composer (components/CommentComposer.tsx) who is being answered. */
export const REPLY_EVENT = "authority:comment-reply";
export type ReplyDetail = { id: string; name: string };

export type CommentView = {
  id: string;
  userId: string;
  name: string;
  image: string | null;
  body: string;
  removed: boolean;
  ago: string;
  at: string;
  photo: { full: string; small: string; width: number; height: number } | null;
  likes: number;
  liked: boolean;
  mine: boolean;
};

const t = copy.comments;

/** One comment: photo, name and text, time · likes · Reply, and the heart. Replies are smaller. */
export function CommentItem({ c, reply = false }: { c: CommentView; reply?: boolean }) {
  const [liked, setLiked] = useState(c.liked);
  const [likes, setLikes] = useState(c.likes);
  const [pending, start] = useTransition();

  const like = () => {
    const next = !liked;
    setLiked(next);
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)));
    start(async () => {
      const r = await toggleCommentLike(c.id);
      if (r.ok && typeof r.count === "number") {
        setLiked(!!r.liked);
        setLikes(r.count);
      } else {
        setLiked(!next);
        setLikes((n) => Math.max(0, n + (next ? -1 : 1)));
      }
    });
  };

  return (
    <div className={`flex items-start gap-2.5 ${reply ? "ml-[44px]" : ""}`}>
      <Avatar name={c.name} image={c.image} size={reply ? 28 : 34} />
      <div className="min-w-0 flex-1">
        <p className="text-[0.84375rem] leading-snug whitespace-pre-line">
          <b className="mr-1 font-semibold">{c.name}</b>
          {c.removed ? <span className="text-mute italic">{t.removed}</span> : c.body}
        </p>
        {!c.removed && c.photo && (
          <a href={c.photo.full} target="_blank" rel="noopener" className="mt-2 block w-fit">
            {/* Served from our own API, so next/image doesn't apply. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.photo.small} alt={t.photoAlt(c.name)} width={c.photo.width} height={c.photo.height} loading="lazy" className="h-auto max-h-72 w-auto max-w-full rounded-xl border border-line object-contain" />
          </a>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 text-[0.71875rem] font-semibold text-mute">
          <time dateTime={c.at}>{c.ago}</time>
          {likes > 0 && <span aria-live="polite">{t.likes(likes)}</span>}
          {!c.removed && (
            <button type="button" className="text-error" onClick={() => window.dispatchEvent(new CustomEvent<ReplyDetail>(REPLY_EVENT, { detail: { id: c.id, name: c.name } }))}>
              {t.reply}
            </button>
          )}
          {!c.removed && !c.mine && (
            <span className="flex gap-3 [&_*]:!text-[0.71875rem] [&_*]:!font-semibold">
              <ReportButton targetType="comment" targetId={c.id} />
              <BlockButton userId={c.userId} />
            </span>
          )}
        </div>
      </div>
      {!c.removed && (
        <button
          type="button"
          onClick={like}
          disabled={pending}
          aria-pressed={liked}
          aria-label={liked ? t.unlike : t.like}
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${liked ? "text-[#c0392b]" : "text-mute/70 hover:text-ink"}`}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
          </svg>
        </button>
      )}
    </div>
  );
}
