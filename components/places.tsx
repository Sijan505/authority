import Link from "next/link";
import { OSM_ATTRIBUTION } from "@/lib/places/logic";

/**
 * "Source: OpenStreetMap · © OpenStreetMap contributors", shown wherever place data appears.
 * OpenStreetMap's licence (ODbL) requires the credit to stay visible, so never hide or remove it.
 */
export function OsmAttribution({ osmUrl, className = "" }: { osmUrl?: string | null; className?: string }) {
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.75rem] text-mute ${className}`} translate="no">
      <span>{OSM_ATTRIBUTION.text}</span>
      <span aria-hidden="true">·</span>
      <a href={OSM_ATTRIBUTION.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
        {OSM_ATTRIBUTION.copyright}
      </a>
      {osmUrl && (
        <>
          <span aria-hidden="true">·</span>
          <a href={osmUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
            View on OpenStreetMap
          </a>
        </>
      )}
    </p>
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
