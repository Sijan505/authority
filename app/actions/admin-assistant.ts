"use server";

import { adminPlaceAction } from "@/app/actions/admin-places";
import { type DbSection, sectionByDb } from "@/config/places";
import { HELP, type Where, parseCommand } from "@/lib/admin-commands";
import { assertAdmin } from "@/lib/access";
import { runAction } from "@/lib/action";
import { db } from "@/lib/db";
import { isListedId, isMemberId, parseOsmRef } from "@/lib/places/osm";
import type { ActionState } from "@/lib/validation";

// Admin → Assistant: runs one typed command (lib/admin-commands.ts). Changes go through
// adminPlaceAction, so they get the same admin check, rate limit and audit log as the buttons
// on Admin → Places. No AI and no outside service.

const LIMIT = { max: 300, windowSeconds: 600 };

type Row = { osmId: string; name: string; section: string; city: string; isFeatured: boolean; isHidden: boolean };
const rowSelect = { osmId: true, name: true, section: true, city: true, isFeatured: true, isHidden: true } as const;

/** A place's ID if the text is one (n123, a-…, m-…, or an OpenStreetMap link). */
const asId = (text: string) => parseOsmRef(text) ?? (isListedId(text.trim()) || isMemberId(text.trim()) ? text.trim() : null);

/** Places named `name`: an exact name (any case) first, else names containing it. */
async function lookup(name: string, where: { section?: DbSection; city?: string; isFeatured?: boolean } = {}) {
  const id = asId(name);
  if (id) return db.place.findMany({ where: { ...where, osmId: id }, select: rowSelect, take: 10 });
  const exact = await db.place.findMany({ where: { ...where, name: { equals: name, mode: "insensitive" } }, select: rowSelect, take: 10 });
  if (exact.length) return exact;
  return db.place.findMany({ where: { ...where, name: { contains: name, mode: "insensitive" } }, select: rowSelect, orderBy: { name: "asc" }, take: 10 });
}

const label = (r: Row) => `${r.name} (${sectionByDb(r.section)?.name ?? r.section}, ${r.city}, ID ${r.osmId})`;

/** One place, or a message saying none or several matched (with IDs to use instead). */
function one(rows: Row[], name: string, what: string): Row | string {
  if (rows.length === 1) return rows[0];
  if (!rows.length) return `No ${what} matches "${name}". Try "find ${name}".`;
  const unique = [...new Map(rows.map((r) => [r.osmId, r])).values()];
  if (unique.length === 1) return unique[0];
  return `"${name}" matches ${unique.length >= 10 ? "10 or more" : unique.length} places. Use the full name or the ID:\n${unique.map((r) => `• ${label(r)}`).join("\n")}`;
}

/** Runs an Admin → Places action, as its buttons do. */
async function placeAction(fields: Record<string, string>) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  return adminPlaceAction({}, form);
}
const base = (w: Where) => ({ section: w.section.key, city: w.city });

export async function runAdminCommand(text: string): Promise<ActionState> {
  return runAction("admin-assistant", LIMIT, async (): Promise<ActionState> => {
    await assertAdmin();
    const parsed = parseCommand(String(text ?? "").slice(0, 1000));
    if (!parsed.ok) return { message: parsed.error };
    const c = parsed.command;

    switch (c.kind) {
      case "help":
        return { ok: true, message: HELP };

      case "list": {
        const picks = await db.place.findMany({
          where: { section: c.where.section.db, city: c.where.city, isFeatured: true },
          orderBy: [{ featuredRank: "asc" }, { createdAt: "asc" }],
          select: { name: true, typeLabel: true, phone: true, isHidden: true, authorityNote: true },
        });
        if (!picks.length) return { ok: true, message: `${c.where.section.name}, ${c.where.city} has no picks yet. They are added on the first visit to that list.` };
        const lines = picks.map((p, i) => `${i + 1}. ${p.name}${p.typeLabel ? ` · ${p.typeLabel}` : ""}${p.phone ? "" : " · no phone"}${p.isHidden ? " · HIDDEN" : ""}${p.authorityNote ? ` · note: ${p.authorityNote}` : ""}`);
        return { ok: true, message: `${c.where.section.name}, ${c.where.city}: ${picks.length} picks\n${lines.join("\n")}` };
      }

      case "find": {
        const rows = await lookup(c.name);
        if (!rows.length) return { ok: true, message: `Nothing named "${c.name}" is stored.` };
        const lines = rows.map((r) => `• ${label(r)}: ${r.isFeatured ? "Authority pick" : "not a pick"}${r.isHidden ? ", HIDDEN" : ""}`);
        return { ok: true, message: `${rows.length >= 10 ? "First 10 matches" : `${rows.length} found`}:\n${lines.join("\n")}` };
      }

      case "add":
        return placeAction({ op: "add-listed", ...base(c.where), name: c.name, category: c.category, area: c.area, phone: c.phone, note: c.note });

      case "feature": {
        const id = asId(c.name);
        // An OpenStreetMap link or ID is added straight from OpenStreetMap, like "Add by link".
        if (id && !isListedId(id) && !isMemberId(id)) return placeAction({ op: "add-feature", ...base(c.where), placeId: id });
        const r = one(await lookup(c.name, { section: c.where.section.db, city: c.where.city, isFeatured: false }), c.name, `stored place in ${c.where.section.name}, ${c.where.city} that isn't already a pick`);
        return typeof r === "string" ? { message: r } : placeAction({ op: "feature", ...base(c.where), placeId: r.osmId });
      }

      case "remove": {
        const r = one(await lookup(c.name, { section: c.where.section.db, city: c.where.city, isFeatured: true }), c.name, `pick in ${c.where.section.name}, ${c.where.city}`);
        if (typeof r === "string") return { message: r };
        if (!c.confirmed) return { message: `This takes ${r.name} off the ${c.where.section.name} ${c.where.city} picks${isListedId(r.osmId) ? " and deletes it, because it was added by hand" : ""}. To go ahead, send:\nremove ${r.name} from ${c.where.section.key} ${c.where.city.toLowerCase()} confirm` };
        return placeAction({ op: "unfeature", ...base(c.where), placeId: r.osmId });
      }

      case "move": {
        const r = one(await lookup(c.name, { section: c.where.section.db, city: c.where.city, isFeatured: true }), c.name, `pick in ${c.where.section.name}, ${c.where.city}`);
        return typeof r === "string" ? { message: r } : placeAction({ op: c.direction, ...base(c.where), placeId: r.osmId });
      }

      case "note": {
        const r = one(await lookup(c.name, { section: c.where.section.db, city: c.where.city, isFeatured: true }), c.name, `pick in ${c.where.section.name}, ${c.where.city}`);
        return typeof r === "string" ? { message: r } : placeAction({ op: "note", ...base(c.where), placeId: r.osmId, note: c.note });
      }

      case "hide":
      case "unhide": {
        const r = one(await lookup(c.name), c.name, "stored place");
        if (typeof r === "string") return { message: r };
        if (c.kind === "hide" && !c.confirmed) return { message: `This hides ${label(r)} from every list and page. To go ahead, send:\nhide ${r.name} confirm` };
        const s = sectionByDb(r.section);
        if (!s) return { message: "That place's section isn't known." };
        return placeAction({ op: c.kind, section: s.key, city: r.city, placeId: r.osmId });
      }

      case "sync":
        return placeAction({ op: "sync", ...base(c.where) });
    }
  });
}
