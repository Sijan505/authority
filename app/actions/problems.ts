"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { copy } from "@/content/copy";
import { assertAdmin, assertViewer } from "@/lib/access";
import { runAction } from "@/lib/action";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { sendTeamEmail } from "@/lib/mail";
import { notify } from "@/lib/notify";
import { siteUrl } from "@/lib/site-url";
import { fieldErrors, type ActionState } from "@/lib/validation";

// Account → Report a problem. Any signed-in member can send one; every admin is told in the app
// (and on their phone), and a copy goes to the Authority inbox. Admins resolve them in Admin → Problems.

const t = copy.problems;
const CATEGORIES = t.categories.map((c) => c.value) as [string, ...string[]];

const problemSchema = z.object({
  category: z.enum(CATEGORIES, { message: t.errors.category }),
  message: z.string().trim().min(10, t.errors.short).max(2000, t.errors.long),
  page: z.string().trim().max(300).optional().default(""),
});

/** A short "Chrome on Android" style description of the member's device, for the team. */
function describeDevice(ua: string) {
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Other";
  const browser = /EdgA?\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const app = /standalone|wv\)/.test(ua) ? " (app)" : "";
  return `${browser} on ${os}${app}`.slice(0, 80);
}

export async function submitProblem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("problem", { max: 10, windowSeconds: 3600 }, async (): Promise<ActionState> => {
    const viewer = await assertViewer();
    const parsed = problemSchema.safeParse({
      category: formData.get("category") ?? "",
      message: formData.get("message") ?? "",
      page: formData.get("page") ?? "",
    });
    if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please check the highlighted fields." };
    const v = parsed.data;
    // Only a path on this site is kept, never a full URL someone typed.
    const page = v.page.startsWith("/") && !v.page.startsWith("//") ? v.page : "";
    const device = describeDevice((await headers()).get("user-agent") ?? "");

    const report = await db.problemReport.create({
      data: { userId: viewer.user.id, category: v.category, message: v.message, page, device },
    });
    await audit(db, { actorId: viewer.user.id, action: "problem.create", targetType: "problem", targetId: report.id, details: { category: v.category } });

    const name = viewer.user.name ?? viewer.user.username ?? "A member";
    const label = t.categories.find((c) => c.value === v.category)?.label ?? v.category;
    after(async () => {
      const admins = await db.user.findMany({ where: { role: "ADMIN", status: "ACTIVE", id: { not: viewer.user.id } }, select: { id: true } });
      for (const a of admins) {
        try {
          await notify(a.id, { type: "problem.new", ...t.notice(name, label), link: "/admin/problems", actorId: viewer.user.id });
        } catch (err) {
          console.error("[problems] notify", err);
        }
      }
      const contact = viewer.user.email.endsWith(".invalid") ? null : viewer.user.email;
      await sendTeamEmail(
        `Problem report: ${label} (${name})`,
        `${name}${viewer.user.username ? ` (@${viewer.user.username})` : ""} reported a problem.\n\nAbout: ${label}\nScreen: ${page || "—"}\nDevice: ${device}\n\n${v.message}\n\nSee and resolve it: ${siteUrl()}/admin/problems`,
        contact ?? undefined,
      );
    });

    revalidatePath("/app/account/report");
    revalidatePath("/admin/problems");
    return { ok: true, message: t.sent };
  });
}

/** Admin: mark a report resolved (with an optional note the member sees), or open it again. */
export async function resolveProblem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAction("admin", { max: 120, windowSeconds: 600 }, async (): Promise<ActionState> => {
    const admin = await assertAdmin();
    const id = String(formData.get("id") ?? "");
    const reopen = formData.get("reopen") === "1";
    const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
    const report = await db.problemReport.findUnique({ where: { id }, select: { id: true, userId: true, status: true } });
    if (!report) return { message: "That report no longer exists." };

    await db.problemReport.update({
      where: { id },
      data: reopen
        ? { status: "OPEN", resolvedById: null, resolvedAt: null }
        : { status: "RESOLVED", adminNote: note, resolvedById: admin.user.id, resolvedAt: new Date() },
    });
    await audit(db, { actorId: admin.user.id, action: reopen ? "problem.reopen" : "problem.resolve", targetType: "problem", targetId: id, details: { note: !!note } });
    if (!reopen && report.status !== "RESOLVED" && report.userId) {
      const userId = report.userId;
      after(() => notify(userId, { type: "problem.resolved", ...t.resolvedNotice, link: "/app/account/report", actorId: admin.user.id }).catch((err) => console.error("[problems] notify", err)));
    }
    revalidatePath("/admin/problems");
    revalidatePath("/app/account/report");
    return { ok: true, message: reopen ? "Opened again." : report.userId ? "Marked resolved. The member has been told." : "Marked resolved." };
  });
}
