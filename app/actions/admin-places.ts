"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { browseCities, placeSections, sectionByKey } from "@/config/places";
import { assertAdmin } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { OsmError, isListedId, isMemberId, isOsmId, parseOsmRef, safePhone, safeUrl } from "@/lib/places/osm";
import { runSync } from "@/lib/places/service";
import { syncOne } from "@/lib/places/sync";
import { type ActionState, slugify } from "@/lib/validation";

// Admin → Places: featured picks (from OpenStreetMap or added by hand), hidden places and
// syncing from OpenStreetMap.
// Every action checks the ADMIN role on the server and is written to audit_logs.

const LIMIT = { max: 200, windowSeconds: 600 };

const schema = z.object({
  op: z.enum(["feature", "unfeature", "up", "down", "note", "hide", "unhide", "sync", "add-feature", "add-hide", "add-listed"]),
  section: z.enum(placeSections.map((s) => s.key) as [string, ...string[]]),
  city: z.enum(browseCities as [string, ...string[]]),
  placeId: z.string().trim().max(300).optional().default(""),
  note: z.string().trim().max(280, "Keep the note under 280 characters.").optional().default(""),
});

/** A place added by hand, for one OpenStreetMap doesn't have. */
const listedSchema = z.object({
  name: z.string().trim().min(2, "Enter the place's name.").max(200),
  category: z.string().trim().max(40),
  area: z.string().trim().max(300).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  website: z.string().trim().max(500).optional().default(""),
});

const done = (message: string): ActionState => {
  revalidatePath("/admin/places");
  revalidatePath("/app/places", "layout");
  return { ok: true, message };
};

export async function adminPlaceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin-places", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = schema.safeParse({
      op: formData.get("op"),
      section: formData.get("section"),
      city: formData.get("city"),
      placeId: formData.get("placeId") ?? "",
      note: formData.get("note") ?? "",
    });
    if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Please check the form." };
    const v = parsed.data;
    const section = sectionByKey(v.section)!;
    const city = v.city as (typeof browseCities)[number];
    const actorId = admin.user.id;
    const where = { section: section.db, city };

    if (v.op === "sync") {
      try {
        const stored = await runSync(section, city);
        await audit(db, { actorId, action: "place.sync", targetType: "place", targetId: `${section.db}:${city}`, details: { stored } });
        return done(`Synced ${stored} places from OpenStreetMap.`);
      } catch (err) {
        console.error("[admin-places] sync:", err instanceof Error ? err.message : err);
        return { message: "OpenStreetMap isn't responding right now. Please try again in a few minutes." };
      }
    }

    const nextRank = async () => ((await db.place.aggregate({ where: { ...where, isFeatured: true }, _max: { featuredRank: true } }))._max.featuredRank ?? -1) + 1;

    if (v.op === "add-listed") {
      const l = listedSchema.safeParse({
        name: formData.get("name") ?? "",
        category: formData.get("category") ?? "",
        area: formData.get("area") ?? "",
        phone: formData.get("phone") ?? "",
        website: formData.get("website") ?? "",
      });
      if (!l.success) return { message: l.error.issues[0]?.message ?? "Please check the form." };
      const cat = section.categories.find((c) => c.key === l.data.category);
      if (!cat) return { message: "Choose a category." };
      const phone = l.data.phone ? safePhone(l.data.phone) : null;
      if (l.data.phone && !phone) return { message: "That phone number doesn't look right." };
      const website = l.data.website ? safeUrl(l.data.website) : null;
      if (l.data.website && !website) return { message: "That website link doesn't look right." };
      // An "a-" ID like the lists in config/curated.ts use: a-pokhara-thrift-house, -2 if taken.
      const stem = `a-${city.toLowerCase()}-${slugify(l.data.name).replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "place"}`;
      const taken = new Set((await db.place.findMany({ where: { ...where, osmId: { startsWith: stem } }, select: { osmId: true } })).map((p) => p.osmId));
      let osmId = stem;
      for (let n = 2; taken.has(osmId); n++) osmId = `${stem}-${n}`;
      if (!isListedId(osmId)) return { message: "Please use a shorter name." };
      const fields = { name: l.data.name, category: cat.key, typeLabel: cat.label, address: l.data.area || null, phone, website, openingHours: null, lat: null, lng: null };
      await db.$transaction([
        db.place.create({ data: { osmId, ...where, ...fields, isFeatured: true, featuredRank: await nextRank(), authorityNote: v.note || null } }),
        audit(db, { actorId, action: "place.feature", targetType: "place", targetId: osmId, details: { section: section.db, city, listed: true, name: l.data.name } }),
      ]);
      return done(`Added ${l.data.name} as an Authority pick.`);
    }

    // Places added by hand (a-…) or by members (m-…) are managed by their ID, like any other pick.
    const osmId = parseOsmRef(v.placeId) ?? (isListedId(v.placeId.trim()) || isMemberId(v.placeId.trim()) ? v.placeId.trim() : null);
    if (!osmId) return { message: "Paste an OpenStreetMap link (openstreetmap.org/node/…) or an ID like n123." };
    const key = { osmId_section_city: { osmId, ...where } };
    const target = { targetType: "place", targetId: osmId };

    switch (v.op) {
      case "add-feature":
      case "add-hide": {
        const feature = v.op === "add-feature";
        try {
          const existing = await db.place.findUnique({ where: key });
          if (feature && existing?.isFeatured) return { message: "That place is already an Authority pick here." };
          const row = await syncOne(db, section, city, osmId, feature ? { isFeatured: true, featuredRank: await nextRank(), ...(v.note ? { authorityNote: v.note } : {}) } : { isHidden: true });
          if (!row) return { message: "OpenStreetMap has no named place with that ID." };
        } catch (err) {
          if (err instanceof OsmError && err.reason === "bad-id") return { message: err.message };
          console.error("[admin-places] add:", err instanceof Error ? err.message : err);
          return { message: "OpenStreetMap isn't responding right now. Please try again in a few minutes." };
        }
        if (!feature) await db.place.updateMany({ where: { osmId }, data: { isHidden: true } });
        await audit(db, { actorId, action: feature ? "place.feature" : "place.hide", ...target, details: { section: section.db, city, note: v.note || null } });
        return done(feature ? "Added as an Authority pick." : "Hidden from public lists and pages.");
      }

      case "feature": {
        const row = await db.place.findUnique({ where: key });
        if (!row) return { message: "That place isn't in this section and city. Add it by its OpenStreetMap link." };
        if (row.isFeatured) return { message: "That place is already an Authority pick here." };
        const rank = await nextRank();
        await db.$transaction([
          db.place.update({ where: key, data: { isFeatured: true, featuredRank: rank } }),
          audit(db, { actorId, action: "place.feature", ...target, details: { section: section.db, city } }),
        ]);
        return done("Added as an Authority pick.");
      }

      case "hide":
        // Hidden everywhere this place is listed, not only in this section and city.
        if (!(await db.place.count({ where: { osmId } }))) return { message: "That place isn't stored yet. Use Hide by link." };
        await db.$transaction([
          db.place.updateMany({ where: { osmId }, data: { isHidden: true } }),
          audit(db, { actorId, action: "place.hide", ...target, details: { section: section.db, city } }),
        ]);
        return done("Hidden from public lists and pages.");

      case "unhide":
        await db.$transaction([
          db.place.updateMany({ where: { osmId }, data: { isHidden: false } }),
          audit(db, { actorId, action: "place.unhide", ...target, details: { section: section.db, city } }),
        ]);
        return done("Visible again.");

      case "unfeature": {
        const row = await db.place.findUnique({ where: key });
        if (!row?.isFeatured) return { message: "That place isn't an Authority pick here." };
        // A place added by hand has nothing to fall back to, so removing it deletes it.
        await db.$transaction([
          isOsmId(osmId) ? db.place.update({ where: key, data: { isFeatured: false, featuredRank: null } }) : db.place.delete({ where: key }),
          audit(db, { actorId, action: "place.unfeature", ...target, details: { section: section.db, city } }),
        ]);
        return done("Removed from Authority picks.");
      }

      case "note": {
        const row = await db.place.findUnique({ where: key });
        if (!row?.isFeatured) return { message: "That place isn't an Authority pick here." };
        await db.$transaction([
          db.place.update({ where: key, data: { authorityNote: v.note || null } }),
          audit(db, { actorId, action: "place.note", ...target, details: { section: section.db, city, from: row.authorityNote, to: v.note || null } }),
        ]);
        return done("Note saved.");
      }

      case "up":
      case "down": {
        const picks = await db.place.findMany({ where: { ...where, isFeatured: true }, orderBy: [{ featuredRank: "asc" }, { createdAt: "asc" }] });
        const i = picks.findIndex((p) => p.osmId === osmId);
        const j = v.op === "up" ? i - 1 : i + 1;
        if (i < 0 || j < 0 || j >= picks.length) return { message: "It can't move further." };
        [picks[i], picks[j]] = [picks[j], picks[i]];
        await db.$transaction([
          ...picks.map((p, rank) => db.place.update({ where: { id: p.id }, data: { featuredRank: rank } })),
          audit(db, { actorId, action: "place.reorder", ...target, details: { section: section.db, city, order: picks.map((p) => p.osmId) } }),
        ]);
        return done("Order saved.");
      }
    }
  });
}
