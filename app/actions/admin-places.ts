"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { browseCities, placeSections, sectionByKey } from "@/config/places";
import { assertAdmin } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { PlacesError, isPlaceId } from "@/lib/places/google-api";
import { getPlaceSummary, refreshPlaces, upsertPlaceRow } from "@/lib/places/service";
import type { ActionState } from "@/lib/validation";

// Admin → Places: featured picks, hidden places and refreshing Google data.
// Every action checks the ADMIN role on the server and is written to audit_logs.

const LIMIT = { max: 200, windowSeconds: 600 };

const schema = z.object({
  op: z.enum(["feature", "unfeature", "up", "down", "note", "hide", "unhide", "refresh"]),
  section: z.enum(placeSections.map((s) => s.key) as [string, ...string[]]),
  city: z.enum(browseCities as [string, ...string[]]),
  placeId: z
    .string()
    .trim()
    .max(300)
    .optional()
    .default("")
    .transform((v) => v.replace(/^place_id:/, "")),
  note: z.string().trim().max(280, "Keep the note under 280 characters.").optional().default(""),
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

    if (v.op === "refresh") {
      const r = await refreshPlaces({ where, force: true });
      await audit(db, { actorId, action: "place.refresh", targetType: "place", targetId: `${section.db}:${city}`, details: r });
      return done(`Refreshed ${r.refreshed} of ${r.checked} places from Google${r.failed ? ` (${r.failed} failed; see the server log)` : ""}.`);
    }

    if (!isPlaceId(v.placeId)) return { message: "That doesn't look like a Google place ID." };
    const placeId = v.placeId;
    const key = { googlePlaceId_section_city: { googlePlaceId: placeId, ...where } };
    const row = await db.place.findUnique({ where: key });
    const target = { targetType: "place", targetId: placeId };

    switch (v.op) {
      case "feature":
      case "hide": {
        // Check the ID with Google first; this also stores its category and lat/lng.
        let place;
        try {
          place = await getPlaceSummary(placeId);
        } catch (err) {
          if (err instanceof PlacesError && err.reason === "not-found") return { message: "Google has no place with that ID." };
          console.error("[admin-places] lookup:", err instanceof Error ? err.message : err);
          return { message: "Couldn't reach Google to check this place. Please try again." };
        }
        if (!place) return { message: "Google has no place with that ID." };

        if (v.op === "feature") {
          if (row?.isFeatured) return { message: "That place is already an Authority pick here." };
          const last = await db.place.aggregate({ where: { ...where, isFeatured: true }, _max: { featuredRank: true } });
          await db.$transaction(async (tx) => {
            const rank = (last._max.featuredRank ?? -1) + 1;
            await upsertPlaceRow(section, city, place, { isFeatured: true, featuredRank: rank, ...(v.note ? { authorityNote: v.note } : {}) }, tx);
            await audit(tx, { actorId, action: "place.feature", ...target, details: { section: section.db, city, note: v.note || null } });
          });
          return done("Added as an Authority pick.");
        }

        // Hidden everywhere this place is listed, not only in this section and city.
        await db.$transaction(async (tx) => {
          await upsertPlaceRow(section, city, place, { isHidden: true }, tx);
          await tx.place.updateMany({ where: { googlePlaceId: placeId }, data: { isHidden: true } });
          await audit(tx, { actorId, action: "place.hide", ...target, details: { section: section.db, city } });
        });
        return done("Hidden from public lists and pages.");
      }

      case "unhide":
        await db.$transaction([
          db.place.updateMany({ where: { googlePlaceId: placeId }, data: { isHidden: false } }),
          audit(db, { actorId, action: "place.unhide", ...target, details: { section: section.db, city } }),
        ]);
        return done("Visible again.");

      case "unfeature":
        if (!row?.isFeatured) return { message: "That place isn't an Authority pick here." };
        await db.$transaction([
          db.place.update({ where: key, data: { isFeatured: false, featuredRank: null } }),
          audit(db, { actorId, action: "place.unfeature", ...target, details: { section: section.db, city } }),
        ]);
        return done("Removed from Authority picks.");

      case "note":
        if (!row?.isFeatured) return { message: "That place isn't an Authority pick here." };
        await db.$transaction([
          db.place.update({ where: key, data: { authorityNote: v.note || null } }),
          audit(db, { actorId, action: "place.note", ...target, details: { section: section.db, city, from: row.authorityNote, to: v.note || null } }),
        ]);
        return done("Note saved.");

      case "up":
      case "down": {
        const picks = await db.place.findMany({ where: { ...where, isFeatured: true }, orderBy: [{ featuredRank: "asc" }, { createdAt: "asc" }] });
        const i = picks.findIndex((p) => p.googlePlaceId === placeId);
        const j = v.op === "up" ? i - 1 : i + 1;
        if (i < 0 || j < 0 || j >= picks.length) return { message: "It can't move further." };
        [picks[i], picks[j]] = [picks[j], picks[i]];
        await db.$transaction([
          ...picks.map((p, rank) => db.place.update({ where: { id: p.id }, data: { featuredRank: rank } })),
          audit(db, { actorId, action: "place.reorder", ...target, details: { section: section.db, city, order: picks.map((p) => p.googlePlaceId) } }),
        ]);
        return done("Order saved.");
      }
    }
  });
}
