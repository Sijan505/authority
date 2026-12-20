"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { collabText as t } from "@/content/brand-collabs";
import { copy } from "@/content/copy";
import { AccessError, assertAdmin, assertPro } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { visibleCollabWhere } from "@/lib/brand-collab-access";
import { deleteCollabPhoto, saveCollabPhoto } from "@/lib/brand-collab-photo";
import {
  COLLAB_PHOTO_MAX_BYTES,
  MAX_LISTED,
  NOTE_MAX,
  type BroadcastAudience,
  isCollabStatus,
  brandCollabSchema,
  broadcastSchema,
  broadcastText,
  deadlineFromInput,
  fillRenewal,
  isCollabOpen,
} from "@/lib/brand-collabs";
import { db } from "@/lib/db";
import { deleteThen, flash } from "@/lib/flash";
import { endingWithin } from "@/lib/membership";
import { notify, notifyMany, previewOf } from "@/lib/notify";
import { TEAM } from "@/lib/notification-feed";
import { activeMemberWhere, adminUserWhere } from "@/lib/social";
import { fieldErrors, idSchema, type ActionState } from "@/lib/validation";

const LIMIT = { max: 120, windowSeconds: 300 };

function refresh(id?: string) {
  revalidatePath("/app/brand-collabs");
  revalidatePath("/admin/brand-collabs");
  if (id) {
    revalidatePath(`/app/brand-collabs/${id}`);
    revalidatePath(`/admin/brand-collabs/${id}`);
  }
}

/** The picked photo, if one was sent and it's a reasonable image. */
function photoFrom(formData: FormData): File | null | "bad" {
  const f = formData.get("photo");
  if (!(f instanceof File) || f.size === 0) return null;
  if (!f.type.startsWith("image/") || f.size > COLLAB_PHOTO_MAX_BYTES) return "bad";
  return f;
}

/** Admin: create or update a brand collab. "Notify members" tells every member about it. */
export async function saveBrandCollab(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const result = await runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = brandCollabSchema.safeParse({
      id: formData.get("id"),
      brand: formData.get("brand"),
      title: formData.get("title"),
      details: formData.get("details"),
      category: formData.get("category"),
      section: formData.get("section"),
      subtitle: formData.get("subtitle") ?? "",
      offer: formData.get("offer") ?? "",
      offerNote: formData.get("offerNote") ?? "",
      facts: formData.get("facts") ?? "",
      city: formData.get("city") ?? "",
      deadline: formData.get("deadline"),
      status: formData.get("status") || undefined,
      audience: formData.get("audience") || undefined,
      notify: formData.get("notify"),
      removePhoto: formData.get("removePhoto"),
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };
    const photo = photoFrom(formData);
    if (photo === "bad") return { errors: { photo: "Choose a photo (JPEG, PNG or WebP)." }, message: "Please check the highlighted fields." };
    const { id, notify: shouldNotify, removePhoto, deadline, ...rest } = parsed.data;
    const data = { ...rest, deadline: deadline ? deadlineFromInput(deadline) : null };

    const before = id ? await db.brandCollab.findUnique({ where: { id }, select: { photoPath: true } }) : null;
    if (id && !before) return { message: "That collab no longer exists." };
    // The members it's shown to before it's public: only real, active members count.
    const picked = [...new Set(formData.getAll("viewers").map(String))].slice(0, MAX_LISTED);
    const listed =
      data.audience === "listed" && picked.length
        ? (await db.user.findMany({ where: { id: { in: picked }, ...activeMemberWhere() }, select: { id: true } })).map((u) => u.id)
        : [];
    const saved = await db.$transaction(async (tx) => {
      const row = id ? await tx.brandCollab.update({ where: { id }, data }) : await tx.brandCollab.create({ data: { ...data, createdById: admin.user.id } });
      await tx.brandCollabViewer.deleteMany({ where: { collabId: row.id, ...(listed.length ? { userId: { notIn: listed } } : {}) } });
      if (listed.length) await tx.brandCollabViewer.createMany({ data: listed.map((userId) => ({ collabId: row.id, userId })), skipDuplicates: true });
      return row;
    });

    // The photo: a new one replaces the old; "Remove photo" clears it.
    let photoPath = before?.photoPath ?? null;
    if (photo) {
      try {
        photoPath = await saveCollabPhoto(saved.id, photo);
      } catch (err) {
        console.error("[brand-collabs] photo", err);
        await flash("warning", `“${saved.title}” saved, but the photo could not be stored. Try another photo.`);
        refresh(saved.id);
        return { ok: true, message: saved.id };
      }
    } else if (removePhoto) photoPath = null;
    if (photoPath !== (before?.photoPath ?? null)) {
      await db.brandCollab.update({ where: { id: saved.id }, data: { photoPath } });
      after(() => deleteCollabPhoto(before?.photoPath));
    }

    await audit(db, {
      actorId: admin.user.id,
      action: id ? "brand_collab.update" : "brand_collab.create",
      targetType: "brand_collab",
      targetId: saved.id,
      details: { brand: saved.brand, title: saved.title, section: saved.section, category: saved.category, status: saved.status },
    });

    const announce = shouldNotify && isCollabOpen(saved);
    if (announce) await announceCollab(saved, admin.user.id);
    refresh(saved.id);
    const verb = saved.status === "draft" ? "saved as a draft" : id ? "saved" : "posted";
    await flash("success", `“${saved.title}” ${verb}${announce ? " and members notified" : ""}.`);
    return { ok: true, message: saved.id };
  });
  if (result.ok) redirect(`/admin/brand-collabs/${result.message}`);
  return result;
}

/** Tells the members who can see a collab about it, in the app and on their phones (after the response). */
async function announceCollab(c: { id: string; brand: string; title: string; audience: string }, actorId: string) {
  // Shown to all members: everyone hears. Listed: only the listed members.
  const members = await db.user.findMany({
    where: { ...activeMemberWhere(), ...(c.audience === "all" ? {} : { brandCollabsListed: { some: { collabId: c.id } } }) },
    select: { id: true },
  });
  notifyMany(
    members.map((m) => m.id),
    {
      type: "brand.new",
      title: t.notice.title(c.brand),
      text: t.notice.text(TEAM, c.brand, c.title),
      preview: previewOf(c.title),
      link: `/app/brand-collabs/${c.id}`,
      actorId,
    },
  );
}

/** Admin: publish a draft (members are notified), close a collab, or reopen it. */
export async function setBrandCollabStatus(formData: FormData) {
  const admin = await assertAdmin();
  const id = String(formData.get("id") ?? "");
  const status = formData.get("status");
  if (!isCollabStatus(status)) return;
  const before = await db.brandCollab.findUnique({ where: { id }, select: { status: true } });
  const saved = before ? await db.brandCollab.update({ where: { id }, data: { status } }).catch(() => null) : null;
  if (!saved || !before) {
    await flash("error", "That collab no longer exists.");
  } else {
    const published = before.status === "draft" && status === "open";
    const action = published ? "publish" : status === "closed" ? "close" : status === "draft" ? "unpublish" : "reopen";
    await audit(db, { actorId: admin.user.id, action: `brand_collab.${action}`, targetType: "brand_collab", targetId: id, details: { title: saved.title } });
    if (published && isCollabOpen(saved)) await announceCollab(saved, admin.user.id);
    const done = { publish: "published and members notified", close: "closed", unpublish: "moved back to drafts", reopen: "reopened" }[action];
    await flash("success", `“${saved.title}” ${done}.`);
  }
  refresh(id);
}

/** Admin: permanently deletes a collab, everyone's interest in it, and its photo. */
export async function deleteBrandCollab(formData: FormData) {
  const admin = await assertAdmin();
  const id = String(formData.get("id") ?? "");
  await deleteThen("brand collab", "/admin/brand-collabs", async () => {
    const gone = await db.$transaction(async (tx) => {
      const c = await tx.brandCollab.findUnique({ where: { id }, select: { brand: true, title: true, photoPath: true } });
      if (!c) return null;
      await tx.brandCollab.delete({ where: { id } });
      await audit(tx, { actorId: admin.user.id, action: "brand_collab.delete", targetType: "brand_collab", targetId: id, details: { brand: c.brand, title: c.title } });
      return c;
    });
    if (gone) after(() => deleteCollabPhoto(gone.photoPath));
    refresh(id);
    return gone?.title ?? null;
  });
}

/** Member: "I'm interested" (with an optional note), or take it back. Admins are told. */
export async function toggleCollabInterest(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("collab-interest", { max: 30, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const viewer = await assertPro();
    const parsed = idSchema.safeParse(formData.get("collabId"));
    if (!parsed.success) return { message: copy.errors.generic };
    const collabId = parsed.data;
    const userId = viewer.user.id;
    const note = String(formData.get("note") ?? "").trim().slice(0, NOTE_MAX);

    const outcome = await db.$transaction(async (tx) => {
      const collab = await tx.brandCollab.findFirst({ where: { id: collabId, ...visibleCollabWhere(viewer) }, select: { brand: true, title: true, status: true, deadline: true } });
      if (!collab) throw new AccessError(t.gone);
      const mine = await tx.brandCollabInterest.findUnique({ where: { collabId_userId: { collabId, userId } } });
      if (mine) {
        await tx.brandCollabInterest.delete({ where: { id: mine.id } });
        return { interested: false as const };
      }
      if (!isCollabOpen(collab)) throw new AccessError(t.gone);
      await tx.brandCollabInterest.create({ data: { collabId, userId, note } });
      return { interested: true as const, collab };
    });

    if (outcome.interested) {
      const admins = await db.user.findMany({ where: adminUserWhere(), select: { id: true } });
      const name = viewer.user.name?.trim() || "A member";
      notifyMany(
        admins.map((a) => a.id),
        {
          type: "brand.interest",
          title: t.interestNotice.title(outcome.collab.brand),
          text: t.interestNotice.text(name, outcome.collab.brand, outcome.collab.title),
          preview: note ? previewOf(note) : undefined,
          link: `/admin/brand-collabs/${collabId}`,
          actorId: userId,
        },
      );
    }
    refresh(collabId);
    return { ok: true, message: outcome.interested ? t.saved : t.removed };
  });
}

/** Who a notification from the admin goes to: active members, a field's members, one member, or members ending soon. */
async function recipientsFor(audience: BroadcastAudience, fieldId?: string, targetId?: string, days?: number): Promise<{ id: string; endsAt?: Date }[]> {
  const where = activeMemberWhere();
  if (audience === "field") return db.user.findMany({ where: { ...where, fieldId }, select: { id: true } });
  if (audience === "member") return db.user.findMany({ where: { id: targetId, status: { not: "SUSPENDED" } }, select: { id: true } });
  if (audience === "expiring") return endingWithin(days ?? 7);
  return db.user.findMany({ where, select: { id: true } });
}
/** Admin: a notification from "AUTHORITY team", in the app and on members' phones. */
export async function sendBroadcast(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin-broadcast", { max: 20, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = broadcastSchema.safeParse({
      title: formData.get("title"),
      text: formData.get("text"),
      link: formData.get("link"),
      audience: formData.get("audience"),
      fieldId: formData.get("fieldId"),
      targetId: formData.get("targetId"),
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };
    const { title, text, link, audience } = parsed.data;
    const fieldId = audience === "field" ? parsed.data.fieldId : undefined;
    const targetId = audience === "member" ? parsed.data.targetId : undefined;
    const days = audience === "expiring" ? parsed.data.days : undefined;

    const people = await recipientsFor(audience, fieldId, targetId, days);
    if (!people.length) return { message: t.broadcast.none };

    // The log keeps the window with the audience ("expiring:7"); the message is kept as written, with {left} and {date}.
    const row = await db.adminBroadcast.create({
      data: {
        title,
        text,
        link,
        audience: days ? `${audience}:${days}` : audience,
        fieldId: fieldId ?? null,
        targetId: targetId ?? null,
        recipients: people.length,
        sentById: admin.user.id,
      },
    });
    await audit(db, { actorId: admin.user.id, action: "broadcast.send", targetType: "admin_broadcast", targetId: row.id, details: { title, audience, fieldId, targetId, days, recipients: people.length } });

    // On the phone: "Authority" with the logo (no icon is passed, so the app's own is shown), then the title and message,
    // with each member's own {left} and {date} filled in.
    const noticeFor = (p: { endsAt?: Date }) => {
      const body = p.endsAt ? broadcastText(fillRenewal(title, p.endsAt), fillRenewal(text, p.endsAt)) : broadcastText(title, text);
      return { type: "admin.message" as const, title: t.broadcast.pushTitle, text: body, preview: body, link, actorId: admin.user.id };
    };
    after(async () => {
      let failed = 0;
      for (let i = 0; i < people.length; i += 8) {
        const results = await Promise.allSettled(people.slice(i, i + 8).map((p) => notify(p.id, noticeFor(p))));
        for (const r of results) {
          if (r.status !== "rejected") continue;
          failed++;
          console.error("[broadcast]", r.reason);
        }
      }
      await db.adminBroadcast.update({ where: { id: row.id }, data: { failed, status: "sent" } }).catch((err) => console.error("[broadcast] log", err));
    });
    revalidatePath("/admin/notifications");
    return { ok: true, message: t.broadcast.sent(people.length) };
  });
}
