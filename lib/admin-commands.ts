// The admin assistant's commands (Admin → Assistant): plain sentences turned into the same
// actions as the buttons on Admin → Places. No AI: a fixed set of phrasings, so a command
// either does exactly what it says or explains what it didn't understand. Pure (no database),
// so it is unit-tested directly; app/actions/admin-assistant.ts runs the result.

import { type BrowseCity, type SectionConfig, browseCities, placeSections } from "@/config/places";

export type Where = { section: SectionConfig; city: BrowseCity };

export type Command =
  | { kind: "help" }
  | { kind: "list"; where: Where }
  | { kind: "find"; name: string }
  | { kind: "add"; name: string; where: Where; category: string; area: string; phone: string; note: string }
  | { kind: "feature"; name: string; where: Where }
  | { kind: "remove"; name: string; where: Where; confirmed: boolean }
  | { kind: "move"; name: string; where: Where; direction: "up" | "down" }
  | { kind: "note"; name: string; where: Where; note: string }
  | { kind: "hide"; name: string; confirmed: boolean }
  | { kind: "unhide"; name: string }
  | { kind: "sync"; where: Where };

export type Parsed = { ok: true; command: Command } | { ok: false; error: string };

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

const SECTIONS = placeSections.map((s) => s.key).join(", ");
const CITIES = browseCities.join(", ");

/**
 * The section and city in a phrase such as "gaas chitwan", "Gaas in Chitwan" or "chitwan gaas".
 * Every other word must be a filler ("in", "the", "list", "of").
 */
export function parseWhere(text: string): Where | { error: string } {
  const words = fold(text).split(/[\s,]+/).filter(Boolean);
  let section: SectionConfig | undefined;
  let city: BrowseCity | undefined;
  for (const w of words) {
    const s = placeSections.find((x) => x.key === w);
    const c = browseCities.find((x) => fold(x) === w);
    if (s) section = s;
    else if (c) city = c;
    else if (!["in", "the", "list", "of", "for", "at"].includes(w)) return { error: `I didn't understand "${w}" in "${text.trim()}". Say a section (${SECTIONS}) and a city (${CITIES}), e.g. "gaas chitwan".` };
  }
  if (!section) return { error: `Which section? Add one of: ${SECTIONS}.` };
  if (!city) return { error: `Which city? Add one of: ${CITIES}.` };
  return { section, city };
}

/** A section's category from its key or label ("cafe", "Café", "fine dining"), or null. */
export function findCategory(section: SectionConfig, text: string) {
  const t = fold(text).replace(/[-\s]+/g, " ");
  return section.categories.find((c) => fold(c.key).replace(/-/g, " ") === t || fold(c.label) === t) ?? null;
}

const categoryList = (section: SectionConfig) => section.categories.map((c) => c.key).join(", ");

/** Strips a trailing "confirm" (needed before remove and hide run). */
function confirmFlag(text: string) {
  const m = /^(.*?)[\s,.!]+confirm[.!]?$/i.exec(text.trim());
  return m ? { text: m[1], confirmed: true } : { text: text.trim(), confirmed: false };
}

const needName = (verb: string) => ({ ok: false as const, error: `Which place? e.g. "${verb} Everest Momo …".` });

/** Parses one command. Errors say what was missing and show the right phrasing. */
export function parseCommand(input: string): Parsed {
  const text = input.trim().replace(/\s+/g, " ");
  if (!text) return { ok: false, error: 'Type a command, or "help" to see them all.' };
  const ok = (command: Command): Parsed => ({ ok: true, command });
  const where = (s: string) => parseWhere(s);
  let m: RegExpExecArray | null;

  if (/^(help|\?|commands)$/i.test(text)) return ok({ kind: "help" });

  if ((m = /^(?:list|show)\s+(.+)$/i.exec(text))) {
    const w = where(m[1]);
    return "error" in w ? { ok: false, error: w.error } : ok({ kind: "list", where: w });
  }

  if ((m = /^(?:find|search)\s+(.+)$/i.exec(text))) return ok({ kind: "find", name: m[1].trim() });

  if ((m = /^sync\s+(.+)$/i.exec(text))) {
    const w = where(m[1]);
    return "error" in w ? { ok: false, error: w.error } : ok({ kind: "sync", where: w });
  }

  // add NAME to SECTION CITY as CATEGORY [at ADDRESS] [phone PHONE] [note TEXT]
  if ((m = /^add\s+(.+?)\s+to\s+(.+?)(?:\s+as\s+(.+?))?(?:\s+at\s+(.+?))?(?:\s+phone\s+(.+?))?(?:\s+note\s+(.+))?$/i.exec(text))) {
    const [, name, whereText, cat, area = "", phone = "", note = ""] = m;
    const w = where(whereText);
    if ("error" in w) return { ok: false, error: w.error };
    if (!cat) return { ok: false, error: `Add a category with "as …": ${categoryList(w.section)}. e.g. "add ${name} to ${w.section.key} ${fold(w.city)} as ${w.section.categories[0].key}".` };
    const c = findCategory(w.section, cat);
    if (!c) return { ok: false, error: `"${cat}" isn't a ${w.section.name} category. Use one of: ${categoryList(w.section)}.` };
    return ok({ kind: "add", name: name.trim(), where: w, category: c.key, area: area.trim(), phone: phone.trim(), note: note.trim() });
  }

  if ((m = /^(?:feature|pick)\s+(.+?)\s+in\s+(.+)$/i.exec(text))) {
    const w = where(m[2]);
    return "error" in w ? { ok: false, error: w.error } : ok({ kind: "feature", name: m[1].trim(), where: w });
  }

  if ((m = /^remove\s+(.+)$/i.exec(text))) {
    const c = confirmFlag(m[1]);
    const r = /^(.+?)\s+from\s+(.+)$/i.exec(c.text);
    if (!r) return { ok: false, error: 'Say where to remove it from, e.g. "remove Everest Momo from gaas chitwan".' };
    const w = where(r[2]);
    return "error" in w ? { ok: false, error: w.error } : ok({ kind: "remove", name: r[1].trim(), where: w, confirmed: c.confirmed });
  }

  if ((m = /^move\s+(.+?)\s+(up|down)\s+in\s+(.+)$/i.exec(text))) {
    const w = where(m[3]);
    return "error" in w ? { ok: false, error: w.error } : ok({ kind: "move", name: m[1].trim(), where: w, direction: m[2].toLowerCase() as "up" | "down" });
  }

  // note NAME in SECTION CITY: TEXT   (an empty text clears the note)
  if ((m = /^note\s+(.+?)\s+in\s+([^:]+):\s*(.*)$/i.exec(text))) {
    const w = where(m[2]);
    return "error" in w ? { ok: false, error: w.error } : ok({ kind: "note", name: m[1].trim(), where: w, note: m[3].trim() });
  }
  if (/^note\b/i.test(text)) return { ok: false, error: 'Write it as "note Everest Momo in gaas chitwan: Try the jhol momo." (an empty note clears it).' };

  if ((m = /^(?:unhide|show)\s+(.+)$/i.exec(text))) return ok({ kind: "unhide", name: m[1].trim() });

  if ((m = /^hide\s+(.*)$/i.exec(text))) {
    const c = confirmFlag(m[1]);
    return c.text ? ok({ kind: "hide", name: c.text, confirmed: c.confirmed }) : needName("hide");
  }

  return { ok: false, error: `I don't know "${text.split(" ")[0]}". Type "help" to see the commands.` };
}

/** The help text: every command with an example. */
export const HELP = [
  "Commands (sections: gaas, baas, kapas; cities: Kathmandu, Pokhara, Chitwan):",
  "",
  "list gaas chitwan: the Authority picks, in order",
  "find everest momo: where a place is listed, and whether it's a pick or hidden",
  "add Cafe X to gaas kathmandu as cafe at Jhamsikhel phone +977 980-0000000 note Great flat white",
  "    (as …: cafe, bakery, restaurant, fine-dining; at, phone and note are optional)",
  "feature Cafe X in gaas kathmandu: make a stored OpenStreetMap place a pick",
  "remove Cafe X from gaas kathmandu confirm: no longer a pick",
  "move Cafe X up in gaas kathmandu (or down)",
  "note Cafe X in gaas kathmandu: Try the cheesecake. (an empty note clears it)",
  "hide Cafe X confirm: hidden everywhere   |   unhide Cafe X",
  "sync gaas pokhara: refresh places from OpenStreetMap (takes up to a minute)",
  "",
  "A place can also be named by its ID or OpenStreetMap link. Every change is logged, like the buttons on Admin → Places.",
].join("\n");
