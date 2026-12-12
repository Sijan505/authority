import type { CSSProperties } from "react";

/**
 * Inline CSS custom properties, plus an "-rgb" twin ("200 150 42") for each hex colour.
 * Older Safari (iOS 15) has no color-mix(), so the build gives each color-mix() a fallback
 * of rgb(var(--x-rgb) / N%) (config/legacy-css-loader.cjs); this keeps that working for colours
 * set in a style attribute, such as a field's accent.
 */
export function cssVars(vars: Record<string, string>): CSSProperties {
  const out: Record<string, string> = { ...vars };
  for (const [k, v] of Object.entries(vars)) {
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim());
    if (hex) {
      const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
      out[`${k}-rgb`] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(" ");
    } else {
      const ref = /^var\((--[\w-]+)\)$/.exec(v.trim());
      if (ref) out[`${k}-rgb`] = `var(${ref[1]}-rgb)`;
    }
  }
  return out as CSSProperties;
}
