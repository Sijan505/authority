// OpenStreetMap client (Overpass API): free, no key, no account. Used only by the server
// (lib/places/sync.ts) to copy places into the database, never on a page view, because
// public Overpass servers can take 10-40 seconds to answer.
//
// Overpass usage policy: keep requests modest and identify the client. We sync each
// section and city at most about once a week, so a handful of requests a day.

import {
  type BrowseCity,
  type SectionConfig,
  SYNC_MAX_PLACES,
  cityCentres,
} from "@/config/places";

/** Public Overpass servers, asked at the same time; the first good answer is used. */
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
/** Waits before each retry round when every server is busy (the servers ask for backoff). */
const BACKOFF_MS = [0, 8_000, 20_000];
const TIMEOUT_MS = 50_000;
const USER_AGENT = "places-sync/1.0";

export class OsmError extends Error {
  constructor(
    public reason: "unavailable" | "not-found" | "bad-id",
    message: string,
  ) {
    super(message);
    this.name = "OsmError";
  }
}

export type OsmElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/** A place as stored: everything a list or detail page shows. */
export type PlaceRecord = {
  osmId: string;
  name: string;
  category: string | null;
  typeLabel: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  openingHours: string | null;
  lat: number | null;
  lng: number | null;
};

const PREFIX = { node: "n", way: "w", relation: "r" } as const;
const TYPE = { n: "node", w: "way", r: "relation" } as const;

export const osmIdOf = (el: Pick<OsmElement, "type" | "id">) =>
  `${PREFIX[el.type]}${el.id}`;

/** True for IDs like n123, w456, r789. */
export function isOsmId(id: unknown): id is string {
  return typeof id === "string" && /^[nwr][1-9]\d{0,14}$/.test(id);
}

/**
 * Places Authority verified that OpenStreetMap doesn't have (config/curated.ts), e.g.
 * a-chitwan-bajeko-machha-mahal. They have no OpenStreetMap link, credit or position.
 */
export function isListedId(id: unknown): id is string {
  return (
    typeof id === "string" &&
    /^a-[a-z0-9]+(?:-[a-z0-9]+){0,15}$/.test(id) &&
    id.length <= 90
  );
}

/** A place a member added as their own pick: m-kathmandu-cafe-name. */
export function isMemberId(id: unknown): id is string {
  return (
    typeof id === "string" &&
    /^m-[a-z0-9]+(?:-[a-z0-9]+){0,15}$/.test(id) &&
    id.length <= 90
  );
}

/** Any ID a stored place can have: OpenStreetMap, Authority-listed or member-added. */
export const isPlaceId = (id: unknown): id is string =>
  isOsmId(id) || isListedId(id) || isMemberId(id);

/** Accepts n123, node/123 or an openstreetmap.org link and returns n123, or null. */
export function parseOsmRef(input: string): string | null {
  const s = input.trim();
  if (/^[nwr][1-9]\d{0,14}$/.test(s)) return s;
  const m = s.match(
    /(?:^|openstreetmap\.org\/)(node|way|relation)\/(\d{1,15})(?:$|[/?#])/,
  );
  return m ? `${PREFIX[m[1] as keyof typeof PREFIX]}${m[2]}` : null;
}

export function osmUrl(osmId: string) {
  return `https://www.openstreetmap.org/${TYPE[osmId[0] as keyof typeof TYPE]}/${osmId.slice(1)}`;
}

/** One Overpass query for every category of a section around a city centre. */
export function sectionQuery(section: SectionConfig, city: BrowseCity) {
  const c = cityCentres[city];
  // One clause per tag key (amenity~"^(cafe|restaurant)$"), which Overpass answers faster.
  const byKey = new Map<string, string[]>();
  for (const [k, v] of section.categories.flatMap((cat) => cat.osm))
    byKey.set(k, [...(byKey.get(k) ?? []), v]);
  const parts = [...byKey].map(
    ([k, vs]) =>
      `nwr["${k}"~"^(${vs.join("|")})$"]["name"](around:${c.radiusMeters},${c.lat},${c.lng});`,
  );
  return `[out:json][timeout:45];(${parts.join("")});out center tags ${SYNC_MAX_PLACES * 3};`;
}

export function elementQuery(osmId: string) {
  if (!isOsmId(osmId))
    throw new OsmError("bad-id", "That isn't an OpenStreetMap ID.");
  return `[out:json][timeout:25];${TYPE[osmId[0] as keyof typeof TYPE]}(${osmId.slice(1)});out center tags;`;
}

/** One query for several places by ID: node(id:1,2);way(id:3);… */
export function elementsQuery(osmIds: string[]) {
  const ids = osmIds.filter(isOsmId);
  const parts = (["n", "w", "r"] as const)
    .map(
      (p) =>
        [
          TYPE[p],
          ids.filter((id) => id[0] === p).map((id) => id.slice(1)),
        ] as const,
    )
    .filter(([, list]) => list.length)
    .map(([type, list]) => `${type}(id:${list.join(",")});`);
  return `[out:json][timeout:45];(${parts.join("")});out center tags;`;
}

async function ask(
  endpoint: string,
  query: string,
  signal: AbortSignal,
): Promise<OsmElement[]> {
  const host = new URL(endpoint).host;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    },
    body: new URLSearchParams({ data: query }).toString(),
    cache: "no-store",
    signal,
  });
  if (!res.ok) throw new Error(`${host} ${res.status}`);
  const data = (await res.json()) as {
    elements?: OsmElement[];
    remark?: string;
  };
  // Overpass reports its own timeouts as a "remark" on an otherwise empty 200.
  if (
    !data.elements?.length &&
    data.remark &&
    /timed out|out of memory|runtime error/i.test(data.remark)
  )
    throw new Error(`${host} ${data.remark.slice(0, 80)}`);
  return data.elements ?? [];
}

/**
 * Runs an Overpass query. All public servers are asked at once and the first good answer
 * wins (the others are cancelled); if all fail, it retries with backoff, but never past
 * `budgetMs`, so it always finishes inside a serverless function's time limit.
 */
export async function overpass(
  query: string,
  opts: { backoffMs?: number[]; budgetMs?: number } = {},
): Promise<OsmElement[]> {
  const deadline = Date.now() + (opts.budgetMs ?? 200_000);
  const errors: string[] = [];
  for (const wait of opts.backoffMs ?? BACKOFF_MS) {
    if (wait) {
      if (Date.now() + wait + 15_000 > deadline) break;
      await new Promise((r) => setTimeout(r, wait));
    }
    const remaining = deadline - Date.now();
    if (remaining < 15_000) break;
    const round = new AbortController();
    const timer = setTimeout(
      () => round.abort(),
      Math.min(TIMEOUT_MS, remaining),
    );
    try {
      return await Promise.any(
        ENDPOINTS.map((e) => ask(e, query, round.signal)),
      );
    } catch (err) {
      const reasons = err instanceof AggregateError ? err.errors : [err];
      errors.push(
        ...reasons.map((e) =>
          e instanceof Error
            ? e.name === "AbortError"
              ? "timeout"
              : e.message
            : "error",
        ),
      );
    } finally {
      clearTimeout(timer);
      round.abort(); // cancel the slower servers once one has answered
    }
  }
  throw new OsmError(
    "unavailable",
    `OpenStreetMap (Overpass) isn't responding (${errors.slice(-3).join("; ") || "out of time"}).`,
  );
}

const tidy = (v: string | undefined) => v?.trim().replace(/\s+/g, " ") || null;

/** Only http(s) links; OpenStreetMap values are free text written by anyone. */
export function safeUrl(v: string | undefined): string | null {
  const raw = tidy(v?.split(";")[0]);
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

export function safePhone(v: string | undefined): string | null {
  const first = tidy(v?.split(/[;,]/)[0]);
  return first && /^[+\d][\d\s()./-]{5,24}$/.test(first) ? first : null;
}

function address(t: Record<string, string>) {
  if (t["addr:full"]) return tidy(t["addr:full"]);
  const street = [t["addr:housenumber"], t["addr:street"]]
    .filter(Boolean)
    .join(" ");
  const parts = [
    street,
    t["addr:suburb"] ?? t["addr:neighbourhood"],
    t["addr:city"] ?? t["addr:place"],
  ]
    .map(tidy)
    .filter(Boolean);
  return parts.length ? [...new Set(parts)].join(", ") : null;
}

const pretty = (v: string) =>
  v.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/** The section category an element belongs to, by its tags. */
export function categoryOf(
  section: SectionConfig,
  tags: Record<string, string>,
) {
  return (
    section.categories.find((c) => c.osm.some(([k, v]) => tags[k] === v)) ??
    null
  );
}

/** Converts an Overpass element into a stored place, or null if it has no name or position. */
export function toRecord(
  section: SectionConfig,
  el: OsmElement,
): PlaceRecord | null {
  const t = el.tags ?? {};
  const name = tidy(t["name:en"] ?? t.name);
  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (!name || lat === undefined || lng === undefined) return null;
  const cat = categoryOf(section, t);
  const cuisine = t.cuisine
    ? t.cuisine
        .split(";")
        .slice(0, 2)
        .map((c) => pretty(c.trim()))
        .join(", ")
    : null;
  return {
    osmId: osmIdOf(el),
    name: name.slice(0, 200),
    category: cat?.key ?? null,
    // Picks may sit outside the section's tags (a sports shop in Kapas): label them by their own tag.
    typeLabel:
      [
        cat?.label ??
          ((t.shop ?? t.amenity ?? t.tourism)
            ? pretty(t.shop ?? t.amenity ?? t.tourism)
            : null),
        cuisine,
      ]
        .filter(Boolean)
        .join(" · ") || null,
    address: address(t)?.slice(0, 300) ?? null,
    phone: safePhone(
      t.phone ?? t["contact:phone"] ?? t.mobile ?? t["contact:mobile"],
    ),
    website:
      safeUrl(t.website ?? t["contact:website"] ?? t.url)?.slice(0, 500) ??
      null,
    openingHours: tidy(t.opening_hours)?.slice(0, 300) ?? null,
    lat,
    lng,
  };
}
