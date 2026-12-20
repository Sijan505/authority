"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { copy } from "@/content/copy";
import { AccessError, assertAdmin, assertPro } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { deleteThen, flash } from "@/lib/flash";
import { EVENT_KINDS, formatEventDay, formatEventTime } from "@/lib/events";
import { notify } from "@/lib/notify";
import { activeMemberWhere } from "@/lib/social";
import { eventSchema, fieldErrors, idSchema, type ActionState } from "@/lib/validation";

const LIMIT = { max: 120, windowSeconds: 300 };
const t = copy.events;

function refresh(id?: string) {
  revalidatePath("/app/events", "layout");
  revalidatePath("/app/messages");
  revalidatePath("/admin/events", "layout");
  if (id) revalidatePath(`/app/events/${id}`);
}

/** Tells every active member and every admin about an event, in the app and on their phones. Runs after the response. */
function announce(event: { id: string; kind: keyof typeof EVENT_KINDS; title: string; startsAt: Date }, actorId: string, updated = false) {
  after(async () => {
    const members = await db.user.findMany({
      where: { OR: [activeMemberWhere(), { role: "ADMIN", status: "ACTIVE" }] },
      select: { id: true },
    });
    const notice = (updated ? t.updatedNotice : t.notice)(EVENT_KINDS[event.kind].label, event.title, `${formatEventDay(event.startsAt)}, ${formatEventTime(event.startsAt)}`);
    for (const m of members) {
      try {
        await notify(m.id, { type: "event.new", ...notice, link: `/app/events/${event.id}`, actorId });
      } catch (err) {
        console.error("[events] notify", err);
      }
    }
  });
}

/** Admin: create or update an event. "Notify members" announces it once it's published. */
export async function saveEvent(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const result = await runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = eventSchema.safeParse({
      id: formData.get("id") || undefined,
      kind: formData.get("kind"),
      title: formData.get("title"),
      description: formData.get("description") ?? "",
      venue: formData.get("venue"),
      city: formData.get("city") ?? "",
      startsAt: formData.get("startsAt") ?? "",
      endsAt: formData.get("endsAt") || undefined,
      capacity: formData.get("capacity") || undefined,
      published: formData.get("published") ?? undefined,
      notify: formData.get("notify") ?? undefined,
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };
    const { id, notify: shouldNotify, ...data } = parsed.data;

    const saved = id
      ? await db.event.update({ where: { id }, data }).catch(() => null)
      : await db.event.create({ data: { ...data, createdById: admin.user.id } });
    if (!saved) return { message: "That event no longer exists." };
    await audit(db, { actorId: admin.user.id, action: id ? "event.update" : "event.create", targetType: "event", targetId: saved.id, details: { title: saved.title, kind: saved.kind } });
    // Still to come, or happening now: everyone hears about it (unless the box was unticked).
    const current = (saved.endsAt ?? saved.startsAt) > new Date();
    if (shouldNotify && saved.published && current) announce(saved, admin.user.id, !!id);
    refresh(saved.id);
    const name = `“${saved.title}”`;
    if (saved.published) await flash("success", `Event ${name} ${id ? "saved" : "created"}${shouldNotify && current ? " and everyone notified" : ""}.`);
    else await flash("warning", `Event ${name} saved, but members cannot see it because Published is not ticked.`);
    return { ok: true };
  });
  if (result.ok) redirect("/admin/events");
  return result;
}

/** Admin: permanently deletes an event and its RSVPs. */
export async function deleteEvent(formData: FormData) {
  const admin = await assertAdmin();
  const id = String(formData.get("id") ?? "");
  await deleteThen("event", "/admin/events", async () => {
    const title = await db.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id }, select: { title: true, kind: true, startsAt: true } });
      if (!event) return null;
      await tx.event.delete({ where: { id } });
      await audit(tx, { actorId: admin.user.id, action: "event.delete", targetType: "event", targetId: id, details: event });
      return event.title;
    });
    refresh(id);
    return title;
  });
}

/** Member: say you're going, or take it back. Full events take no new names. */
export async function toggleRsvp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("rsvp", { max: 30, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await assertPro();
    const parsed = idSchema.safeParse(formData.get("eventId"));
    if (!parsed.success) return { message: copy.errors.generic };
    const eventId = parsed.data;
    const userId = viewer.user.id;

    const going = await db.$transaction(async (tx) => {
      const event = await tx.event.findFirst({ where: { id: eventId, published: true }, select: { startsAt: true, endsAt: true, capacity: true } });
      if (!event) throw new AccessError(t.gone);
      const mine = await tx.eventRsvp.findUnique({ where: { eventId_userId: { eventId, userId } } });
      if (mine) {
        await tx.eventRsvp.delete({ where: { eventId_userId: { eventId, userId } } });
        return false;
      }
      if ((event.endsAt ?? event.startsAt) < new Date()) throw new AccessError(t.over);
      if (event.capacity !== null && (await tx.eventRsvp.count({ where: { eventId } })) >= event.capacity) throw new AccessError(t.full);
      await tx.eventRsvp.create({ data: { eventId, userId } });
      return true;
    });
    refresh(eventId);
    return { ok: true, message: going ? t.going : t.notGoing };
  });
}
