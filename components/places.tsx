import Link from "next/link";
import { GOOGLE_ATTRIBUTION } from "@/lib/places/logic";

/**
 * "Source: Google" plus the Google Maps text attribution, shown with every Google rating,
 * review and place name. Google Maps Platform terms require it to stay visible and
 * unaltered: never hide it, restyle it out of view, translate it or remove it.
 * (Text attribution follows Google's guidelines for Places data shown without a map:
 * "Google Maps" in Roboto/Arial, grey, not smaller than 12px.)
 */
export function GoogleAttribution({ mapsUri, className = "" }: { mapsUri?: string | null; className?: string }) {
  return (
    <p className={`google-attribution flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.75rem] text-mute ${className}`} translate="no">
      <span>{GOOGLE_ATTRIBUTION.text}</span>
      <span aria-hidden="true">·</span>
      <span className="google-wordmark" style={{ fontFamily: "Roboto, Arial, sans-serif", fontSize: "12px", fontWeight: 500, letterSpacing: 0 }}>
        {GOOGLE_ATTRIBUTION.provider}
      </span>
      {mapsUri && (
        <>
          <span aria-hidden="true">·</span>
          <a href={mapsUri} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
            View on Google Maps
          </a>
        </>
      )}
    </p>
  );
}

/** Five stars filled to the rating, with the number for screen readers and sighted readers. */
export function Stars({ rating, className = "" }: { rating: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, (rating / 5) * 100));
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="font-semibold tabular-nums">{rating.toFixed(1)}</span>
      <span className="relative inline-block text-[0.875rem] leading-none tracking-[0.08em]" aria-hidden="true">
        <span className="text-line">★★★★★</span>
        <span className="absolute inset-0 overflow-hidden text-gold" style={{ width: `${pct}%` }}>
          ★★★★★
        </span>
      </span>
      <span className="sr-only">out of 5</span>
    </span>
  );
}

export function PickBadge({ label }: { label: string }) {
  return <span className="inline-block rounded-full border border-tika bg-tika px-2.5 py-0.5 text-[0.625rem] font-semibold tracking-[0.18em] text-ivory uppercase">{label}</span>;
}

export function PlacesNotice({ heading, body, action }: { heading: string; body: string; action?: { href: string; label: string } }) {
  return (
    <div role="status" className="border border-line bg-paper/70 p-6">
      <h2 className="font-serif text-[1.5rem] leading-tight font-light">{heading}</h2>
      <p className="mt-2 text-mute">{body}</p>
      {action && (
        <Link href={action.href} className="btn btn-sm mt-4">
          {action.label}
        </Link>
      )}
    </div>
  );
}
