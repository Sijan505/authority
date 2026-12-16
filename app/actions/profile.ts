"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { BIO_MAX, cities } from "@/config/site";
import { copy } from "@/content/copy";
import { assertViewer } from "@/lib/access";
import { runAction } from "@/lib/action";
import { db } from "@/lib/db";
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from "@/lib/photo";
import type { ActionState } from "@/lib/validation";

const t = copy.app.photo;

/** Changes the city whose places Gaas, Baas and Kapas show (set first at onboarding). */
export async function updateCity(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("profile", { max: 30, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await assertViewer();
    const parsed = z.enum(cities).safeParse(formData.get("city"));
    if (!parsed.success) return { message: copy.app.account.cityInvalid };
    await db.user.update({ where: { id: viewer.user.id }, data: { city: parsed.data } });
    revalidatePath("/app", "layout");
    return { ok: true, message: copy.app.account.citySaved };
  });
}

/** Saves "About you", the few lines shown on the member's profile. Empty clears it. */
export async function updateBio(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("profile", { max: 30, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await assertViewer();
    const parsed = z.string().trim().max(BIO_MAX, copy.app.account.bioTooLong).safeParse(formData.get("bio") ?? "");
    if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? copy.errors.generic };
    // Line breaks kept, but no more than one blank line in a row.
    const bio = parsed.data.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n");
    await db.user.update({ where: { id: viewer.user.id }, data: { bio: bio || null } });
    revalidatePath("/app", "layout");
    return { ok: true, message: copy.app.account.bioSaved };
  });
}

/** True if the bytes really are a JPEG, PNG or WebP image (not just labelled as one). */
function looksLikeImage(b: Buffer) {
  const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const png = b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp = b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP";
  return jpeg || png || webp;
}

/** Saves the member's photo. The phone has already cropped and shrunk it to a small JPEG. */
export async function uploadPhoto(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("photo", { max: 20, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await assertViewer();
    const file = formData.get("photo");
    if (!(file instanceof File) || file.size === 0) return { message: t.choose };
    if (!PHOTO_TYPES.includes(file.type) || file.size > PHOTO_MAX_BYTES) return { message: t.invalid };
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!looksLikeImage(bytes)) return { message: t.invalid };

    await db.user.update({ where: { id: viewer.user.id }, data: { photo: bytes, photoUpdatedAt: new Date() } });
    revalidatePath("/app", "layout");
    return { ok: true, message: t.saved };
  });
}

/** Removes the uploaded photo; the Google photo (or initial) shows again. */
export async function removePhoto(): Promise<ActionState> {
  return runAction("photo", { max: 20, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await assertViewer();
    await db.user.update({ where: { id: viewer.user.id }, data: { photo: null, photoUpdatedAt: null } });
    revalidatePath("/app", "layout");
    return { ok: true, message: t.removed };
  });
}
