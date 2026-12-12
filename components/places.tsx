import Link from "next/link";
import { copy } from "@/content/copy";
import { fieldConfig } from "@/content/fields";
import { OSM_ATTRIBUTION } from "@/lib/places/logic";
import { cssVars } from "@/lib/css-vars";

// Each place section takes its colours from one of the website's fields, like its world card on Home.
const SECTION_FIELD: Record<string, string> = { gaas: "food", baas: "hospitality", kapas: "fashion" };

/** A section's colours and its Devanagari name, from the Home world cards (content/copy.ts app.tiles). */
export function sectionLook(key: string) {
  const f = fieldConfig(SECTION_FIELD[key] ?? "food");
  const tile = copy.app.tiles.find((x) => x.section === key);
  return { accent: f.accent, tint: f.tint, deva: tile?.deva ?? "", style: cssVars({ "--tile-accent": f.accent, "--tile-tint": f.tint, "--tag": f.accent, "--tag-tint": f.tint }) };
}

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

/** "Authority pick": a small red pill with the star. */
export function PickBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-tika px-2.5 py-0.5 text-[0.6875rem] font-medium text-paper">
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden="true">
        <path d="M12 3l2.4 5.6L20 9.3l-4.3 3.9 1.2 5.8L12 16.1 7.1 19l1.2-5.8L4 9.3l5.6-.7z" />
      </svg>
      {label}
    </span>
  );
}

export function PlacesNotice({ heading, body, action }: { heading: string; body: string; action?: { href: string; label: string } }) {
  return (
    <div role="status" className="ed-card p-6 text-center">
      <h2 className="font-serif text-[1.375rem] leading-tight">{heading}</h2>
      <p className="mx-auto mt-2 max-w-sm text-mute">{body}</p>
      {action && (
        <Link href={action.href} className="btn btn-sm mt-4 !rounded-full">
          {action.label}
        </Link>
      )}
    </div>
  );
}
