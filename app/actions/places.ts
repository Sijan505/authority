"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sectionByKey } from "@/config/places";
import { placeText } from "@/content/place-submissions";
import { AccessError, assertAdmin, canOpenApp, getViewer } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { discardUploads, isOwnUpload, storePlacePhoto } from "@/lib/places/photo-store";
import {
  checkPlace,
  fieldErrorsOf,
  findDuplicates,
  newPlaceId,
  readPlaceForm,
  sectionOfDb,
  submittedToday,
} from "@/lib/places/submissions";
import type { ActionState } from "@/lib/validation";

const t = placeText;
const L = t.limits;

export type Duplicate = { name: string; area: string; status: string; href: string | null };
export type PlaceFormState = ActionState & { duplicates?: Duplicate[] };

const nameOf = (u: { name: string | null; role?: string }) => (u.role === "ADMIN" ? "AUTHORITY team" : (u.name ?? "").trim() || "A member");

function refresh() {
  revalidatePath("/app/places", "layout");
  revalidatePath("/admin/places");
}

/**
 * A member adds a place: checked, then saved as pending (hidden until an admin approves it) with
 * their display name as "Added by". Photos were uploaded by the phone to Blob; here each is
 * processed again and stored for the place. At most 5 a day. A place with the same name in the
 * same area is shown back to the member first, until they confirm it's a different one.
 */
export async function submitPlace(_prev: PlaceFormState, formData: FormData): Promise<PlaceFormState> {
  const uploads = formData.getAll("upload").map(String).filter(Boolean);
  let done = false;
  const result = await runAction("place-submit", { max: 30, windowSeconds: 3600 }, async (): Promise<PlaceFormState> => {
    const viewer = await getViewer();
    if (!viewer || viewer.suspended || !canOpenApp(viewer)) throw new AccessError(t.errors.noAccess);
    const section = sectionByKey(String(formData.get("section") ?? ""));
    if (!section) return { message: t.errors.form };

    const parsed = readPlaceForm(formData);
    if (!parsed.success) {
      const errors = fieldErrorsOf(parsed.error);
      return { message: Object.values(errors)[0] ?? t.errors.form, errors };
    }
    const v = parsed.data;
    const checked = checkPlace(section, v);
    if ("errors" in checked) return { message: Object.values(checked.errors)[0], errors: checked.errors };

    if (uploads.length < L.photosMin || uploads.length > L.photosMax) return { message: t.errors.photosCount, errors: { photos: t.errors.photosCount } };
    if (!uploads.every((p) => isOwnUpload(p, viewer.user.id))) return { message: t.errors.photoUpload, errors: { photos: t.errors.photoUpload } };

    if ((await submittedToday(viewer.user.id)) >= L.perDay) return { message: t.errors.daily };

    if (formData.get("confirmDifferent") !== "1") {
      const dupes = await findDuplicates(section.db, v.name, v.area);
      if (dupes.length) {
        return {
          message: t.form.duplicateHeading,
          duplicates: dupes.map((d) => ({
            name: d.name,
            area: d.address ?? "",
            status: t.status[d.status] ?? d.status,
            href: d.status === "published" ? `/app/places/${section.key}/${d.osmId}` : null,
          })),
        };
      }
    }

    const osmId = await newPlaceId(section, v.name);
    const stored: { blobPath: string; width: number; height: number }[] = [];
    try {
      for (const [i, path] of uploads.entries()) stored.push(await storePlacePhoto(path, osmId, i));
    } catch (err) {
      console.error("[places] photo", err);
      await discardUploads([...uploads, ...stored.map((s) => s.blobPath)]);
      return { message: t.errors.photoType, errors: { photos: t.errors.photoType } };
    }

    const by = nameOf(viewer.user);
    const place = await db.place.create({
      data: {
        osmId,
        section: section.db,
        city: v.area,
        name: v.name,
        category: checked.category.key,
        typeLabel: checked.category.label,
        address: v.area,
        phone: checked.phone,
        openingHours: v.hours || null,
        description: v.why,
        highlights: v.highlights,
        status: "pending",
        addedById: viewer.user.id,
        addedByName: by,
        photos: { create: stored.map((s, i) => ({ ...s, position: i, userId: viewer.user.id })) },
      },
      select: { id: true },
    });
    await audit(db, { actorId: viewer.user.id, action: "place.submit", targetType: "place", targetId: osmId, details: { name: v.name, section: section.db, photos: stored.length, row: place.id } });

    // Every admin hears about it at once (phone and the in-app list).
    const admins = await db.user.findMany({ where: { role: "ADMIN", status: "ACTIVE", id: { not: viewer.user.id } }, select: { id: true } });
    await Promise.all(
      admins.map((a) =>
        notify(a.id, { type: "place.new", ...t.notice.newPlace(by, v.name, section.name), link: "/admin/places", actorId: viewer.user.id }).catch((err) => console.error("[places] notify", err)),
      ),
    );
    refresh();
    done = true;
    return { ok: true, message: t.form.submitted };
  });
  if (done) redirect("/app/places/mine?added=1");
  return result;
}

// ---- Admin ----

async function placeForAdmin(id: string) {
  const place = await db.place.findUnique({ where: { id }, select: { id: true, osmId: true, name: true, section: true, status: true, addedById: true, deletedAt: true } });
  if (!place || place.deletedAt) throw new AccessError(t.errors.gone);
  return place;
}

/** Approve: the place shows on its list, and the member who added it is told. */
export async function approvePlace(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin-places", { max: 200, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const place = await placeForAdmin(String(formData.get("id") ?? ""));
    const claimed = await db.place.updateMany({
      where: { id: place.id, status: { not: "published" }, deletedAt: null },
      data: { status: "published", rejectReason: null, reviewedAt: new Date(), reviewedById: admin.user.id },
    });
    if (!claimed.count) return { ok: true, message: t.admin.approved };
    const section = sectionOfDb(place.section);
    if (place.addedById && place.addedById !== admin.user.id) {
      await notify(place.addedById, { type: "place.approved", ...t.notice.approved(place.name, section.name), link: `/app/places/${section.key}/${place.osmId}`, actorId: admin.user.id });
    }
    await audit(db, { actorId: admin.user.id, action: "place.approve", targetType: "place", targetId: place.osmId, details: { name: place.name } });
    refresh();
    return { ok: true, message: t.admin.approved };
  });
}

/** Reject with a reason the member sees in "Your places". */
export async function rejectPlace(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin-places", { max: 200, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const reason = String(formData.get("reason") ?? "").trim();
    if (reason.length < 3 || reason.length > 300) return { message: t.errors.reason, errors: { reason: t.errors.reason } };
    const place = await placeForAdmin(String(formData.get("id") ?? ""));
    await db.place.update({ where: { id: place.id }, data: { status: "rejected", rejectReason: reason, reviewedAt: new Date(), reviewedById: admin.user.id } });
    if (place.addedById && place.addedById !== admin.user.id) {
      await notify(place.addedById, { type: "place.rejected", ...t.notice.rejected(place.name), link: "/app/places/mine", actorId: admin.user.id });
    }
    await audit(db, { actorId: admin.user.id, action: "place.reject", targetType: "place", targetId: place.osmId, details: { name: place.name, reason } });
    refresh();
    return { ok: true, message: t.admin.rejected };
  });
}

/** Edit any field the member filled in (not the photos). */
export async function editPlace(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin-places", { max: 200, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const place = await placeForAdmin(String(formData.get("id") ?? ""));
    const parsed = readPlaceForm(formData);
    if (!parsed.success) {
      const errors = fieldErrorsOf(parsed.error);
      return { message: Object.values(errors)[0] ?? t.errors.form, errors };
    }
    const v = parsed.data;
    const checked = checkPlace(sectionOfDb(place.section), v);
    if ("errors" in checked) return { message: Object.values(checked.errors)[0], errors: checked.errors };
    await db.place.update({
      where: { id: place.id },
      data: {
        name: v.name,
        category: checked.category.key,
        typeLabel: checked.category.label,
        address: v.area,
        city: v.area,
        phone: checked.phone,
        openingHours: v.hours || null,
        description: v.why,
        highlights: v.highlights,
      },
    });
    await audit(db, { actorId: admin.user.id, action: "place.edit", targetType: "place", targetId: place.osmId, details: { name: v.name } });
    refresh();
    return { ok: true, message: t.admin.saved };
  });
}

/** Takes a place off the list (soft delete: deletedAt is set, nothing is erased). */
export async function removePlace(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin-places", { max: 200, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const place = await placeForAdmin(String(formData.get("id") ?? ""));
    await db.place.update({ where: { id: place.id }, data: { deletedAt: new Date() } });
    await audit(db, { actorId: admin.user.id, action: "place.remove", targetType: "place", targetId: place.osmId, details: { name: place.name } });
    refresh();
    return { ok: true, message: t.admin.removed };
  });
}
