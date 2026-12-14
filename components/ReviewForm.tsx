"use client";

import { useActionState, useState } from "react";
import { deleteReview, saveReview } from "@/app/actions/reviews";
import { copy } from "@/content/copy";
import type { ActionState } from "@/lib/validation";

const t = copy.reviews;
const STAR = "M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8z";

/** Tap 1–5 stars, optionally write a few lines, post. Opens filled in when editing your own review. */
export function ReviewForm({
  kind,
  targetId,
  heading,
  existing,
}: {
  kind: "place" | "event";
  targetId: string;
  heading: string;
  existing: { rating: number; body: string } | null;
}) {
  const [state, action, pending] = useActionState(saveReview, {} as ActionState);
  const [editing, setEditing] = useState(!existing);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);

  // After a successful save, fold the form back up; the page shows the review.
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) setEditing(false);
  }

  if (!editing) {
    return (
      <div className="flex items-center justify-between gap-3">
        {state.ok && state.message ? <p className="text-[0.875rem] text-mute" aria-live="polite">{state.message}</p> : <span />}
        <button type="button" onClick={() => setEditing(true)} className="text-[0.875rem] text-tika underline underline-offset-4">
          {t.edit}
        </button>
      </div>
    );
  }

  const shown = hover || rating;
  return (
    <form action={action} className="ed-card p-4">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="targetId" value={targetId} />
      <input type="hidden" name="rating" value={rating || ""} />
      <p className="ed-kicker text-tika">{existing ? t.yourReview : heading}</p>
      <div className="mt-2 flex items-center gap-1" role="radiogroup" aria-label={heading} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={t.star(n)}
            onClick={() => setRating(n)}
            onMouseEnter={() => setHover(n)}
            className="grid h-10 w-10 place-items-center rounded-full text-gold transition-transform active:scale-90"
          >
            <svg viewBox="0 0 24 24" width={30} height={30} aria-hidden="true">
              <path d={STAR} fill={n <= shown ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
          </button>
        ))}
      </div>
      <textarea
        name="body"
        defaultValue={existing?.body ?? ""}
        maxLength={1000}
        rows={3}
        placeholder={t.placeholder}
        className="input mt-3 w-full resize-y"
      />
      <div className="mt-3 flex items-center gap-3">
        <button type="submit" disabled={pending || !rating} className="btn btn-sm !rounded-full disabled:opacity-50">
          {pending ? "…" : existing ? t.update : t.save}
        </button>
        {existing && (
          <button type="button" onClick={() => setEditing(false)} className="text-[0.875rem] text-mute underline underline-offset-4">
            {t.cancel}
          </button>
        )}
      </div>
      {state.message && !state.ok && (
        <p className="mt-2 text-[0.8125rem] text-error" aria-live="polite">
          {state.message}
        </p>
      )}
    </form>
  );
}

/** Delete your own review, or (admins) anyone's. */
export function DeleteReview({ kind, reviewId, label }: { kind: "place" | "event"; reviewId: string; label: string }) {
  const [state, action, pending] = useActionState(deleteReview, {} as ActionState);
  return (
    <form action={action} className="inline">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="reviewId" value={reviewId} />
      <button type="submit" disabled={pending} className="text-[0.75rem] text-mute underline underline-offset-4 hover:text-error disabled:opacity-50">
        {pending ? "…" : label}
      </button>
      {state.message && !state.ok && <span className="ml-2 text-[0.75rem] text-error">{state.message}</span>}
    </form>
  );
}
