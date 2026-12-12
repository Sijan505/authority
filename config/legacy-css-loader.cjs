/**
 * Turbopack CSS loader that runs after Tailwind and adds fallbacks for Safari 15.4–16.1 (iOS 15),
 * which don't support color-mix(). Lightning CSS (run by Turbopack afterwards) keeps fallbacks.
 *
 * For every declaration that uses color-mix(), an older-browser copy is put right before it:
 *  - color-mix(in …, var(--x) 30%, transparent) → rgb(var(--x-rgb) / 30%)
 *  - color-mix(in …, #abc 30%, transparent)     → the same colour with alpha
 *  - a mix of two colours                        → whichever colour has the larger share
 * and every custom property set to a hex colour (or to another var) gets an "-rgb" twin holding
 * its channels ("200 150 42"), so the rgb(var(--x-rgb) / …) fallbacks resolve in every theme.
 *
 * Tailwind's own colour utilities already come with fallbacks; this covers app/globals.css and
 * arbitrary values like bg-[color-mix(...)].
 */

/** Splits on commas that are not inside parentheses. */
function splitTop(s) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function hexToRgb(hex) {
  let h = hex.slice(1);
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
  if (h.length !== 6 && h.length !== 8) return null;
  const n = (i) => parseInt(h.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
}

/** One colour-mix term: "var(--x) 30%" → { color: "var(--x)", pct: 30 }. */
function term(s) {
  const m = s.match(/^(.*?)(?:\s+(\d+(?:\.\d+)?)%)?$/s);
  return { color: m[1].trim(), pct: m[2] === undefined ? null : Number(m[2]) };
}

/** The fallback for the inside of one color-mix(...), or null if there's no sensible one. */
function fallbackFor(inner) {
  const parts = splitTop(inner);
  if (parts.length !== 3) return null;
  const a = term(parts[1]);
  const b = term(parts[2]);
  // Shares: missing percentages fill up to 100.
  let pa = a.pct;
  let pb = b.pct;
  if (pa === null && pb === null) pa = pb = 50;
  else if (pa === null) pa = 100 - pb;
  else if (pb === null) pb = 100 - pa;

  const isClear = (c) => c.toLowerCase() === "transparent";
  if (isClear(a.color) || isClear(b.color)) {
    const solid = isClear(a.color) ? b : a;
    const share = isClear(a.color) ? pb : pa;
    const c = solid.color;
    const v = c.match(/^var\((--[\w-]+)\)$/);
    if (v) return `rgb(var(${v[1]}-rgb) / ${share}%)`;
    if (/^#[0-9a-f]{3,8}$/i.test(c)) {
      const rgb = hexToRgb(c);
      if (rgb) return `rgb(${rgb.r} ${rgb.g} ${rgb.b} / ${+(rgb.a * share).toFixed(2)}%)`;
    }
    const lit = c.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)\s*\)$/);
    if (lit) return `rgb(${lit[1]} ${lit[2]} ${lit[3]} / ${share}%)`;
    if (/^(white|black)$/i.test(c)) return `rgb(${c.toLowerCase() === "white" ? "255 255 255" : "0 0 0"} / ${share}%)`;
    return share >= 50 ? c : "transparent";
  }
  return pa >= pb ? a.color : b.color;
}

/** Replaces every color-mix(...) in a value, innermost first. Returns null if one can't be replaced. */
function lowerValue(value) {
  let v = value;
  for (let guard = 0; guard < 50; guard++) {
    const i = v.toLowerCase().lastIndexOf("color-mix(");
    if (i < 0) return v;
    let depth = 0;
    let end = -1;
    for (let j = i + "color-mix".length; j < v.length; j++) {
      if (v[j] === "(") depth++;
      else if (v[j] === ")" && --depth === 0) {
        end = j;
        break;
      }
    }
    if (end < 0) return null;
    const fb = fallbackFor(v.slice(i + "color-mix(".length, end));
    if (!fb) return null;
    v = v.slice(0, i) + fb + v.slice(end + 1);
  }
  return null;
}

function transformCss(css) {
  // Declarations: "prop: value" up to ; or }, not crossing braces.
  return css.replace(/([{;]\s*(?:\/\*[\s\S]*?\*\/\s*)*)(--[\w-]+|[a-z-]+)(\s*:\s*)([^;{}]+?)(\s*(?:!important)?\s*)(?=[;}])/gi, (all, pre, prop, colon, value, imp) => {
    // An "-rgb" twin for custom properties holding a hex colour or another var.
    if (prop.startsWith("--") && !prop.endsWith("-rgb")) {
      const hex = value.trim().match(/^#[0-9a-f]{3,8}$/i);
      const ref = value.trim().match(/^var\((--[\w-]+)\)$/);
      if (hex) {
        const rgb = hexToRgb(hex[0]);
        if (rgb) return `${all};${prop}-rgb:${rgb.r} ${rgb.g} ${rgb.b}`;
      } else if (ref && !ref[1].endsWith("-rgb")) {
        return `${all};${prop}-rgb:var(${ref[1]}-rgb)`;
      }
      return all;
    }
    if (!/color-mix\(/i.test(value)) return all;
    const lowered = lowerValue(value);
    if (!lowered || lowered === value) return all;
    return `${pre}${prop}${colon}${lowered}${imp};${prop}${colon}${value}${imp}`;
  });
}

module.exports = function legacyCssLoader(source) {
  return transformCss(String(source));
};
module.exports.transformCss = transformCss;
