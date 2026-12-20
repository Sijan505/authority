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
import { sendEventTicketEmail } from "@/lib/event-mail";
import { notify } from "@/lib/notify";
import { canSeeEvents, paidMemberWhere } from "@/lib/events-server";
import { issueTickets, normalizeTicketCode, ticketUrl } from "@/lib/tickets";
import { eventSchema, fieldErrors, idSchema, type ActionState } from "@/lib/validation";

const LIMIT = { max: 120, windowSeconds: 300 };
const t = copy.events;

function refresh(id?: string) {
  revalidatePath("/app/events", "layout");
  revalidatePath("/app/messages");
  revalidatePath("/admin/events", "layout");
  if (id) revalidatePath(`/app/events/${id}`);
}

type Announced = { id: string; kind: keyof typeof EVENT_KINDS; title: string; venue: string; city: string; startsAt: Date };

/**
 * Tells every paid member and every admin about an event, in the app and on their phones. The
 * first time an event is announced, each of them also gets a ticket, a direct message from the
 * AUTHORITY team and an email; members without a membership get the way to join instead. Runs after the response.
 */
function announce(event: Announced, actorId: string, updated = false) {
  after(async () => {
    const kind = EVENT_KINDS[event.kind].label;
    const when = `${formatEventDay(event.startsAt)}, ${formatEventTime(event.startsAt)}`;
    // Only one save ever claims the first announcement, even if two admins save at once.
    const first = (await db.event.updateMany({ where: { id: event.id, announcedAt: null }, data: { announcedAt: new Date() } })).count === 1;
    const people = await db.user.findMany({
      where: { OR: [paidMemberWhere(), { role: "ADMIN", status: "ACTIVE" }] },
      select: { id: true, name: true, email: true },
    });
    const notice = (first ? t.ticketNotice : updated ? t.updatedNotice : t.notice)(kind, event.title, when);
    for (const p of people) {
      try {
        await notify(p.id, { type: "event.new", ...notice, link: first ? `/app/events/${event.id}/ticket` : `/app/events/${event.id}`, actorId });
      } catch (err) {
        console.error("[events] notify", err);
      }
    }
    if (!first) return;

    const ids = people.map((p) => p.id);
    try {
      await issueTickets(event.id, event.kind, ids);
    } catch (err) {
      console.error("[events] tickets", err);
    }
    const place = [event.venue, event.city].filter(Boolean).join(", ");
    const url = ticketUrl(event.id);
    try {
      const body = t.ticketDm(event.title, when, place, url);
      await db.message.createMany({ data: ids.filter((id) => id !== actorId).map((recipientId) => ({ senderId: actorId, recipientId, body })) });
    } catch (err) {
      console.error("[events] ticket DM", err);
    }
    for (const p of people) {
      if (p.email && !p.email.endsWith(".invalid")) await sendEventTicketEmail(p.email, { name: p.name ?? "", kind, title: event.title, when, place, ticketUrl: url });
    }
    // Members who haven't paid (test accounts and granted memberships too): no ticket, but the way to get one.
    const unpaid = await db.user.findMany({ where: { role: "MEMBER", status: "ACTIVE", NOT: paidMemberWhere() }, select: { id: true } });
    const join = t.joinNotice(kind, event.title);
    for (const u of unpaid) {
      try {
        await notify(u.id, { type: "event.new", ...join, link: "/dashboard/membership", actorId });
      } catch (err) {
        console.error("[events] join notice", err);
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
      placeId: formData.get("placeId") || undefined,
      startsAt: formData.get("startsAt") ?? "",
      endsAt: formData.get("endsAt") || undefined,
      capacity: formData.get("capacity") || undefined,
      published: formData.get("published") ?? undefined,
      notify: formData.get("notify") ?? undefined,
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };
    const { id, notify: shouldNotify, ...data } = parsed.data;
    if (data.placeId && !(await db.place.count({ where: { id: data.placeId, deletedAt: null, isHidden: false, status: "published" } }))) {
      return { errors: { placeId: "That place is no longer listed. Choose another." }, message: "Please check the highlighted fields." };
    }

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
    if (!(await canSeeEvents(viewer))) throw new AccessError(copy.events.locked.body);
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

/** Admin at the door: checks a ticket in. A ticket works once; a second scan shows when it was used. */
export async function checkInTicket(formData: FormData) {
  const admin = await assertAdmin();
  const code = normalizeTicketCode(String(formData.get("code") ?? ""));
  const ticket = await db.eventTicket.findUnique({ where: { code }, select: { id: true, eventId: true, event: { select: { published: true, startsAt: true, endsAt: true } } } });
  let done = false;
  if (ticket && ticket.event.published) {
    done = (await db.eventTicket.updateMany({ where: { id: ticket.id, usedAt: null }, data: { usedAt: new Date(), usedById: admin.user.id } })).count === 1;
    if (done) await audit(db, { actorId: admin.user.id, action: "event.checkin", targetType: "event", targetId: ticket.eventId, details: { code } });
  }
  // Back to where it was checked in: the ticket's own page (the QR) or the admin check-in page.
  if (formData.get("back") === "ticket") redirect(`/ticket/${encodeURIComponent(code)}${done ? "?done=1" : ""}`);
  redirect(`/admin/events/check?code=${encodeURIComponent(code)}${done ? "&done=1" : ""}`);
}
