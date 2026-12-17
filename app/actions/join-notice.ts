"use server";

import { revalidatePath } from "next/cache";
import { joinNotice as t } from "@/content/join-notice";
import { AccessError, assertAdmin, assertViewer, canOpenApp } from "@/lib/access";
import { runAction } from "@/lib/action";
import { db } from "@/lib/db";
import { sendTestJoinNotice } from "@/lib/join-notice";
import type { ActionState } from "@/lib/validation";

/** Account → "Notify me when new members join". Members and admins only. */
export async function setNotifyNewMembers(on: boolean): Promise<ActionState> {
  return runAction("join-notice-pref", { max: 30, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await assertViewer();
    if (!canOpenApp(viewer)) throw new AccessError("Only members can change this.");
    await db.user.update({ where: { id: viewer.user.id }, data: { notifyNewMembers: on === true } });
    revalidatePath("/app/account");
    return { ok: true, message: t.account.saved(on === true) };
  });
}

/** Admin → Notifications → "Send test notification": to the admin's own devices only. */
export async function sendTestJoinNoticeAction(): Promise<ActionState> {
  return runAction("join-notice-test", { max: 10, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const r = await sendTestJoinNotice(admin.user.id);
    revalidatePath("/admin/notifications");
    if (r.status === "not-configured") return { message: t.admin.testNotConfigured };
    if (r.status === "no-devices") return { ok: true, warning: true, message: t.admin.testNoDevices };
    if (!r.reached) return { message: t.admin.testPartial(0, r.failed) };
    if (r.failed) return { ok: true, warning: true, message: t.admin.testPartial(r.reached, r.failed) };
    return { ok: true, message: t.admin.testSent(r.reached) };
  });
}
