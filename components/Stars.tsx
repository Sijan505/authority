import { copy } from "@/content/copy";

const STAR = "M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8z";

/** Five stars filled to a rating (0–5, halves shown). Read-only. */
export function Stars({ value, size = 16, className = "" }: { value: number; size?: number; className?: string }) {
  const label = copy.reviews.outOf(value.toFixed(1).replace(/\.0$/, ""));
  return (
    <span className={`inline-flex items-center gap-[2px] text-gold ${className}`} role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, value - (n - 1)));
        const pct = fill >= 0.75 ? 100 : fill >= 0.25 ? 50 : 0;
        return (
          <svg key={n} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
            <defs>
              <linearGradient id={`st-${n}-${pct}`}>
                <stop offset={`${pct}%`} stopColor="currentColor" />
                <stop offset={`${pct}%`} stopColor="transparent" />
              </linearGradient>
            </defs>
            <path d={STAR} fill={`url(#st-${n}-${pct})`} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        );
      })}
    </span>
  );
}

/** "★ 4.6 · 12 reviews": the compact summary used on cards and headers. */
export function RatingSummary({ average, count, className = "" }: { average: number | null; count: number; className?: string }) {
  if (!count || average === null) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[0.8125rem] ${className}`}>
      <Stars value={average} size={14} />
      <span className="font-medium tabular-nums">{average.toFixed(1)}</span>
      <span className="text-mute">· {copy.reviews.count(count)}</span>
    </span>
  );
}

/** "★ 4.6 (12)": one star, for place cards. */
export function CardRating({ rating, className = "" }: { rating: { average: number; count: number } | null; className?: string }) {
  if (!rating?.count) return null;
  return (
    <span className={`inline-flex items-center gap-1 text-[0.75rem] ${className}`} aria-label={`${copy.reviews.outOf(rating.average.toFixed(1))}, ${copy.reviews.count(rating.count)}`}>
      <svg viewBox="0 0 24 24" width={13} height={13} className="text-gold" aria-hidden="true">
        <path d={STAR} fill="currentColor" />
      </svg>
      <span className="font-medium text-ink tabular-nums" aria-hidden="true">{rating.average.toFixed(1)}</span>
      <span className="text-mute tabular-nums" aria-hidden="true">({rating.count})</span>
    </span>
  );
}
