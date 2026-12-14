import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { DeleteReview, ReviewForm } from "@/components/ReviewForm";
import { Stars } from "@/components/Stars";
import { copy } from "@/content/copy";
import type { ReviewSummary } from "@/lib/reviews";

const t = copy.reviews;
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });

/**
 * The reviews block on a place or event page: the average, the form (or why you can't review),
 * then every review, yours first.
 */
export function Reviews({
  kind,
  targetId,
  summary,
  viewerId,
  isAdmin,
  canReview,
  cantReviewNote,
}: {
  kind: "place" | "event";
  targetId: string;
  summary: ReviewSummary;
  viewerId: string;
  isAdmin: boolean;
  canReview: boolean;
  /** Shown instead of the form when the viewer can't review. */
  cantReviewNote?: string;
}) {
  const { average, count, items, mine } = summary;
  return (
    <section aria-labelledby={`reviews-${kind}`} className="mt-8">
      <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-line pb-2">
        <h2 id={`reviews-${kind}`} className="font-serif text-[1.375rem] leading-none">
          {t.title}
        </h2>
        {count > 0 && <span className="text-[0.75rem] text-mute tabular-nums">{t.count(count)}</span>}
      </div>

      {average !== null && (
        <div className="mb-4 flex items-center gap-3">
          <span className="font-serif text-[2.5rem] leading-none tabular-nums">{average.toFixed(1)}</span>
          <div>
            <Stars value={average} size={18} />
            <p className="mt-0.5 text-[0.75rem] text-mute">{t.count(count)}</p>
          </div>
        </div>
      )}

      {canReview ? (
        <ReviewForm
          kind={kind}
          targetId={targetId}
          heading={kind === "place" ? t.rateThisPlace : t.rateThisEvent}
          existing={mine ? { rating: mine.rating, body: mine.body } : null}
        />
      ) : (
        cantReviewNote && <p className="text-[0.875rem] text-mute">{cantReviewNote}</p>
      )}

      {items.length > 0 ? (
        <ul className="mt-4 divide-y divide-line">
          {items.map((r) => {
            const own = r.user.id === viewerId;
            return (
              <li key={r.id} className="py-4">
                <div className="flex items-center gap-3">
                  <Link href={`/app/members/${r.user.id}`} className="shrink-0">
                    <Avatar name={r.user.name} image={r.user.image} size={36} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.9375rem] font-medium">{own ? t.you : r.user.name}</p>
                    <p className="flex items-center gap-2 text-[0.75rem] text-mute">
                      <Stars value={r.rating} size={13} />
                      <span>
                        {day.format(r.createdAt)}
                        {r.edited ? ` · ${t.edited}` : ""}
                      </span>
                    </p>
                  </div>
                  {(own || isAdmin) && <DeleteReview kind={kind} reviewId={r.id} label={own ? t.delete : t.remove} />}
                </div>
                {r.body && <p className="mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-line">{r.body}</p>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 text-[0.9375rem] text-mute">{kind === "event" ? t.noneEventOver : t.none}</p>
      )}
    </section>
  );
}
