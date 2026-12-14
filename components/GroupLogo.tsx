import { copy } from "@/content/copy";

// The members' group's logo (public/brand): the AUTHORITY star on cream for its avatar in lists,
// and the transparent star with the full wordmark for the group's own header. Vector star and a
// 1373 px wordmark, so both stay sharp on high-density screens. Brand colours: brown #2e1209,
// gold #b07a14, cream #fcfbf0.

/** The group's avatar: the star in a cream seal. Pass alt="" where a visible name sits beside it. */
export function GroupAvatar({ size, alt = copy.group.logoAlt }: { size: number; alt?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a fixed-size SVG; no optimisation to do
    <img src="/brand/members-group-icon.svg" alt={alt} width={size} height={size} className="shrink-0 rounded-full" style={{ width: size, height: size }} />
  );
}

/** Top of the group chat: the transparent star, then the AUTHORITY wordmark and the group's name. */
export function GroupHeaderLogo() {
  const t = copy.group;
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/authority-star.svg" alt="" width={36} height={36} className="h-9 w-9 shrink-0" />
      <span className="min-w-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/authority-wordmark.png" alt={t.logoAlt} width={1373} height={117} className="block h-3.5 w-auto max-w-full sm:h-4" />
        <span className="mt-1 block truncate text-xs" style={{ color: "rgb(46 18 9 / 0.7)" }}>
          {t.headerName}
        </span>
      </span>
    </span>
  );
}
