"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { copy } from "@/content/copy";
import { AccessError, canOpenApp, getViewer } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { fieldErrors, type ActionState } from "@/lib/validation";

// Members' star ratings and reviews of places and events. One each per member, which they can
// change or delete; admins can remove any. Events can be reviewed once they're over, by the
// members who said they were going.

const t = copy.reviews;
const LIMIT = { max: 30, windowSeconds: 600 };

async function member() {
  const viewer = await getViewer();
  if (!viewer || viewer.suspended || !canOpenApp(viewer)) throw new AccessError(t.noAccess);
  return viewer;
}

const reviewSchema = z.object({
  kind: z.enum(["place", "event"]),
  targetId: z.string().trim().min(1).max(40),
  rating: z.coerce.number({ message: t.errors.rating }).int(t.errors.rating).min(1, t.errors.rating).max(5, t.errors.rating),
  body: z.string().trim().max(1000, t.errors.long),
});

function refresh(kind: "place" | "event", id: string) {
  if (kind === "place") revalidatePath("/app/places", "layout");
  else {
    revalidatePath(`/app/events/${id}`);
    revalidatePath("/admin/events", "layout");
  }
}

/** Adds the member's review, or updates the one they already wrote. */
export async function saveReview(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("review", LIMIT, async (): Promise<ActionState> => {
    const viewer = await member();
    const parsed = reviewSchema.safeParse({
      kind: formData.get("kind"),
      targetId: formData.get("targetId"),
      rating: formData.get("rating") ?? "",
      body: formData.get("body") ?? "",
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: fieldErrors(parsed.error).rating ?? t.errors.form };
    const { kind, targetId, rating, body } = parsed.data;
    const userId = viewer.user.id;

    if (kind === "place") {
      const place = await db.place.findUnique({ where: { id: targetId }, select: { id: true, osmId: true, isHidden: true, isFeatured: true, addedById: true } });
      if (!place || place.isHidden || (!place.isFeatured && !place.addedById)) return { message: t.errors.gone };
      if (place.addedById === userId) return { message: t.errors.ownPlace };
      const saved = await db.placeReview.upsert({
        where: { placeId_userId: { placeId: place.id, userId } },
        create: { placeId: place.id, userId, rating, body },
        update: { rating, body },
      });
      await audit(db, { actorId: userId, action: "review.place.save", targetType: "place", targetId: place.osmId, details: { review: saved.id, rating } });
    } else {
      const event = await db.event.findFirst({ where: { id: targetId, published: true }, select: { id: true, startsAt: true, endsAt: true } });
      if (!event) return { message: t.errors.gone };
      if ((event.endsAt ?? event.startsAt) > new Date()) return { message: t.errors.notYet };
      const went = await db.eventRsvp.findUnique({ where: { eventId_userId: { eventId: event.id, userId } } });
      if (!went) return { message: t.errors.notGoing };
      const saved = await db.eventReview.upsert({
        where: { eventId_userId: { eventId: event.id, userId } },
        create: { eventId: event.id, userId, rating, body },
        update: { rating, body },
      });
      await audit(db, { actorId: userId, action: "review.event.save", targetType: "event", targetId: event.id, details: { review: saved.id, rating } });
    }
    refresh(kind, targetId);
    return { ok: true, message: t.saved };
  });
}

/** Deletes a review: the member who wrote it, or an admin. */
export async function deleteReview(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("review", LIMIT, async (): Promise<ActionState> => {
    const viewer = await member();
    const kind = formData.get("kind") === "event" ? "event" : "place";
    const id = String(formData.get("reviewId") ?? "");
    const review =
      kind === "place"
        ? await db.placeReview.findUnique({ where: { id }, select: { id: true, userId: true, placeId: true, rating: true } })
        : await db.eventReview.findUnique({ where: { id }, select: { id: true, userId: true, eventId: true, rating: true } });
    if (!review || (review.userId !== viewer.user.id && !viewer.isAdmin)) return { message: t.errors.notYours };
    if (kind === "place") await db.placeReview.delete({ where: { id } });
    else await db.eventReview.delete({ where: { id } });
    const targetId = "placeId" in review ? review.placeId : review.eventId;
    await audit(db, {
      actorId: viewer.user.id,
      action: `review.${kind}.delete`,
      targetType: kind,
      targetId,
      details: { review: id, by: review.userId, rating: review.rating },
    });
    refresh(kind, targetId);
    return { ok: true, message: t.deleted };
  });
}
