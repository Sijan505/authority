"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAdmin } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { markJoined, postGroupJoin } from "@/lib/group";
import { monthLabel, monthOf } from "@/lib/revenue";
import { adminBulkMembershipSchema, adminMembershipSchema, adminProfileSchema, fieldErrors, userIdSchema, type ActionState } from "@/lib/validation";

// Admin → Members → one member: account settings. Every action checks the ADMIN role
// on the server and records exactly what changed in the audit log.

const LIMIT = { max: 120, windowSeconds: 600 };
const refresh = (userId: string) => {
  revalidatePath("/admin/members");
  revalidatePath(`/admin/members/${userId}`);
  revalidatePath("/app", "layout");
};

/** Name, field, city, contact, status and role. */
export async function adminUpdateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = adminProfileSchema.safeParse({
      userId: formData.get("userId"),
      name: formData.get("name") ?? "",
      fieldId: formData.get("fieldId") ?? "",
      city: formData.get("city") ?? "",
      contact: formData.get("contact") ?? "",
      status: formData.get("status"),
      role: formData.get("role"),
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };
    const v = parsed.data;

    const user = await db.user.findUnique({ where: { id: v.userId } });
    if (!user) return { message: "Member not found." };
    if (user.id === admin.user.id && v.status === "SUSPENDED") return { errors: { status: "You can't suspend yourself." } };
    if (user.id === admin.user.id && v.role !== "ADMIN") return { errors: { role: "You can't remove your own admin access." } };
    if (v.fieldId && !(await db.field.findUnique({ where: { id: v.fieldId }, select: { id: true } }))) return { errors: { fieldId: "Field not found." } };

    const next = { name: v.name, fieldId: v.fieldId || null, city: v.city || null, contact: v.contact, status: v.status, role: v.role };
    const before = { name: user.name, fieldId: user.fieldId, city: user.city, contact: user.contact, status: user.status, role: user.role };
    const changed = (Object.keys(next) as (keyof typeof next)[]).filter((k) => (next[k] ?? null) !== (before[k] ?? null));
    if (changed.length === 0) return { ok: true, message: "No changes." };

    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: next }),
      audit(db, {
        actorId: admin.user.id,
        action: "member.update_profile",
        targetType: "user",
        targetId: user.id,
        details: Object.fromEntries(changed.map((k) => [k, { from: before[k] ?? null, to: next[k] ?? null }])),
      }),
    ]);
    refresh(user.id);
    return { ok: true, message: `Saved: ${changed.join(", ")}.` };
  });
}

/**
 * Membership: "set" makes them a member until a date (extends or shortens the current
 * membership, or starts one with no payment); "end" ends it now, including any
 * already-paid future periods.
 */
export async function adminSetMembership(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = adminMembershipSchema.safeParse({ userId: formData.get("userId"), mode: formData.get("mode"), until: formData.get("until") ?? "" });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the date." };
    const { userId, mode, until } = parsed.data;
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) return { message: "Member not found." };
    const now = new Date();

    const result = await db.$transaction(async (tx) => {
      const live = await tx.subscription.findMany({
        where: { userId, package: "PRO", status: "ACTIVE", expiresAt: { gt: now } },
        orderBy: { expiresAt: "desc" },
      });
      if (mode === "end") {
        if (!live.length) return "Not a member, nothing to end.";
        await tx.subscription.updateMany({ where: { id: { in: live.map((s) => s.id) } }, data: { status: "CANCELLED" } });
        await audit(tx, { actorId: admin.user.id, action: "member.end_membership", targetType: "user", targetId: userId, details: { cancelled: live.map((s) => s.id) } });
        return "Membership ended.";
      }
      const current = live.find((s) => s.startsAt && s.startsAt <= now);
      if (current) {
        // Move the end of the current period; drop any later periods so the new date is the end.
        const later = live.filter((s) => s.id !== current.id);
        await tx.subscription.update({ where: { id: current.id }, data: { expiresAt: until! } });
        if (later.length) await tx.subscription.updateMany({ where: { id: { in: later.map((s) => s.id) } }, data: { status: "CANCELLED" } });
        await audit(tx, {
          actorId: admin.user.id,
          action: "member.change_membership_end",
          targetType: "user",
          targetId: userId,
          details: { from: live[0].expiresAt?.toISOString() ?? null, to: until!.toISOString(), cancelledLater: later.map((s) => s.id) },
        });
        return "Membership end date changed.";
      }
      // Not a member right now: start a membership with no payment attached.
      const days = (until!.getTime() - now.getTime()) / 86_400_000;
      const created = await tx.subscription.create({
        data: { userId, package: "PRO", billingCycle: days > 60 ? "YEARLY" : "MONTHLY", status: "ACTIVE", startsAt: now, expiresAt: until! },
      });
      await audit(tx, {
        actorId: admin.user.id,
        action: "member.grant_membership",
        targetType: "user",
        targetId: userId,
        details: { subscriptionId: created.id, until: until!.toISOString(), payment: "none (given by admin)" },
      });
      // A new or returning member: their visible history starts now (lib/access.ts visibleSince).
      await markJoined(tx, userId, now);
      await postGroupJoin(tx, userId, created.id, now);
      return "Membership started.";
    });
    refresh(userId);
    return { ok: true, message: result };
  });
}

/**
 * A test account: deletes its payments (amounts and receipts leave Payments and Revenue) and
 * its membership history, then gives one membership with no payment so it keeps app access.
 * Keeps the first start date, so the member number stays the same. An admin account only loses
 * its payments: admins open the app without a membership.
 */
export async function adminMakeTestAccount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = userIdSchema.safeParse({ userId: formData.get("userId") });
    if (!parsed.success) return { message: "Invalid request." };
    const userId = parsed.data.userId;
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, role: true, subscriptions: { select: { startsAt: true } }, payments: { select: { id: true, amount: true, status: true, verifiedAt: true } } },
    });
    if (!user) return { message: "Member not found." };
    // Admin accounts open everything without a membership, so they get no new one.
    const isAdmin = user.role === "ADMIN";
    const firstStart =
      user.subscriptions
        .map((s) => s.startsAt)
        .filter((d): d is Date => !!d)
        .sort((a, b) => a.getTime() - b.getTime())[0] ?? new Date();
    await db.$transaction(async (tx) => {
      await tx.payment.deleteMany({ where: { userId } });
      await tx.subscription.deleteMany({ where: { userId } });
      if (!isAdmin)
        await tx.subscription.create({
          data: { userId, package: "PRO", billingCycle: "YEARLY", status: "ACTIVE", startsAt: firstStart, expiresAt: new Date("2099-12-31T00:00:00Z") },
        });
      await audit(tx, {
        actorId: admin.user.id,
        action: "member.make_test_account",
        targetType: "user",
        targetId: userId,
        details: { name: user.name, removedPayments: user.payments.map((p) => ({ amount: p.amount, status: p.status })) },
      });
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/app", "layout");
    // A finalised month keeps its saved total until it's reopened on the Revenue page.
    const months = [...new Set(user.payments.filter((p) => p.status === "VERIFIED" && p.verifiedAt).map((p) => monthOf(p.verifiedAt!)))];
    const finalised = months.length
      ? await db.revenuePeriod.findMany({ where: { month: { in: months }, status: "FINALIZED" }, select: { month: true } })
      : [];
    const note = finalised.length ? ` ${finalised.map((p) => monthLabel(p.month)).join(", ")} is finalised: reopen it on Revenue so its total drops.` : "";
    return { ok: true, message: `Test account: payments removed, ${isAdmin ? "admin access unchanged" : "app access kept"}.${note}` };
  });
}

/** Removes the member's uploaded photo (their Google photo shows again). */
export async function adminRemovePhoto(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = userIdSchema.safeParse({ userId: formData.get("userId") });
    if (!parsed.success) return { message: "Invalid request." };
    await db.user.update({ where: { id: parsed.data.userId }, data: { photo: null, photoUpdatedAt: null } });
    await audit(db, { actorId: admin.user.id, action: "member.remove_photo", targetType: "user", targetId: parsed.data.userId });
    refresh(parsed.data.userId);
    return { ok: true, message: "Photo removed." };
  });
}

/** Issues a new card QR code; the old one stops working (e.g. a lost or shared phone). */
export async function adminResetCardCode(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = userIdSchema.safeParse({ userId: formData.get("userId") });
    if (!parsed.success) return { message: "Invalid request." };
    // Cleared now; a new code is created the next time their card is shown.
    await db.user.update({ where: { id: parsed.data.userId }, data: { memberCode: null } });
    await audit(db, { actorId: admin.user.id, action: "member.reset_card_code", targetType: "user", targetId: parsed.data.userId });
    refresh(parsed.data.userId);
    return { ok: true, message: "Card QR code reset. The old QR no longer works." };
  });
}

/**
 * Deletes a member's account for good. Their profile, login, card, messages, connections,
 * memberships and payment records go with it (the database cascades); articles and places
 * they added stay, without an author. Admin accounts and your own account can't be removed
 * here. The admin must type DELETE to confirm.
 */
export async function adminDeleteMember(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const result = await runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = userIdSchema.safeParse({ userId: formData.get("userId") });
    if (!parsed.success) return { message: "Invalid request." };
    if (String(formData.get("confirm") ?? "").trim() !== "DELETE") return { message: "Type DELETE to confirm." };
    const userId = parsed.data.userId;
    if (userId === admin.user.id) return { message: "You can't remove your own account." };
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, username: true, role: true } });
    if (!user) return { message: "This member has already been removed." };
    if (user.role === "ADMIN") return { message: "Admin accounts can't be removed here." };
    await db.$transaction(async (tx) => {
      await audit(tx, {
        actorId: admin.user.id,
        action: "member.delete",
        targetType: "user",
        targetId: user.id,
        details: { name: user.name, email: user.email, username: user.username },
      });
      await tx.user.delete({ where: { id: user.id } });
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/app", "layout");
    return { ok: true, message: "Member removed." };
  });
  if (result.ok) redirect("/admin/members?removed=1");
  return result;
}

/**
 * Bulk: every member whose membership runs past the date now ends on it, except the members
 * ticked to keep. Memberships that already end sooner are left alone (never lengthened), and
 * any later paid periods are cancelled, as when one member's end date is changed.
 */
export async function adminBulkMembershipEnd(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", LIMIT, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const parsed = adminBulkMembershipSchema.safeParse({ until: formData.get("until") ?? "", keep: formData.getAll("keep").map(String) });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the date." };
    const { until, keep } = parsed.data;
    const now = new Date();

    const live = await db.subscription.findMany({
      where: { package: "PRO", status: "ACTIVE", expiresAt: { gt: now }, userId: { notIn: keep }, user: { role: "MEMBER" } },
      select: { id: true, userId: true, startsAt: true, expiresAt: true },
    });
    const byUser = new Map<string, typeof live>();
    for (const s of live) byUser.set(s.userId, [...(byUser.get(s.userId) ?? []), s]);

    let changed = 0;
    for (const [userId, subs] of byUser) {
      const current = subs.find((s) => s.startsAt && s.startsAt <= now);
      if (!current) continue;
      const later = subs.filter((s) => s.id !== current.id);
      const latestEnd = Math.max(...subs.map((s) => s.expiresAt!.getTime()));
      if (latestEnd <= until.getTime()) continue; // already ends by then
      await db.$transaction(async (tx) => {
        if (current.expiresAt! > until) await tx.subscription.update({ where: { id: current.id }, data: { expiresAt: until } });
        if (later.length) await tx.subscription.updateMany({ where: { id: { in: later.map((s) => s.id) } }, data: { status: "CANCELLED" } });
        await audit(tx, {
          actorId: admin.user.id,
          action: "member.change_membership_end",
          targetType: "user",
          targetId: userId,
          details: { from: new Date(latestEnd).toISOString(), to: until.toISOString(), cancelledLater: later.map((s) => s.id), bulk: true },
        });
      });
      changed++;
    }
    revalidatePath("/admin", "layout");
    revalidatePath("/app", "layout");
    revalidatePath("/dashboard", "layout");
    const kept = keep.length;
    return { ok: true, message: `${changed} membership${changed === 1 ? "" : "s"} now end on the chosen date.${kept ? ` ${kept} kept as they were.` : ""}` };
  });
}
