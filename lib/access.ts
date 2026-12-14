import "server-only";
import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { RENEWAL_REMINDER_DAYS } from "@/config/site";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { sinceWhere, userSince } from "@/lib/visibility";

// Every access decision is made here, on the server, from the database.
// Pages, server actions and API routes all call these helpers.

/** The one paid plan, shown on the site as "Member" (stored as PRO). There is no free plan. */
export type Plan = "PRO";

const ADMIN_PASSWORD_SESSION_HOURS = 8;

export type Viewer = NonNullable<Awaited<ReturnType<typeof getViewer>>>;

/** The signed-in user with their current paid access, or null. Cached per request. */
export const getViewer = cache(async () => {
  const session = await getServerSession(authOptions);
  const id = session?.user?.id;
  if (!id) return null;

  const user = await db.user.findUnique({ where: { id }, include: { field: true } });
  if (!user) return null;

  const now = new Date();
  // Active Pro = verified by an admin, started, and not yet expired.
  const active = await db.subscription.findMany({
    where: { userId: id, package: "PRO", status: "ACTIVE", expiresAt: { gt: now } },
    orderBy: { expiresAt: "desc" },
  });
  const hasPro = active.some((s) => s.startsAt && s.startsAt <= now);

  const suspended = user.status === "SUSPENDED";
  // Admin accounts are never members: they skip onboarding and payment, have no field, and
  // still get every member feature, across all fields.
  const staff = user.role === "ADMIN" && !suspended;
  const onboarded = staff || (!!user.onboardedAt && !!user.fieldId);
  // Membership needs a verified payment; signing in and onboarding alone give no access.
  const plan: Plan | null = staff ? "PRO" : suspended || !onboarded || !hasPro ? null : "PRO";

  // Latest membership expiry across the current period and already-paid renewals.
  const proExpiresAt = plan === "PRO" ? (active[0]?.expiresAt ?? null) : null;
  const daysLeft = proExpiresAt ? Math.ceil((proExpiresAt.getTime() - now.getTime()) / 86_400_000) : null;

  return {
    user,
    plan,
    suspended,
    /** An admin account: member features in every field, without a membership. */
    staff,
    // Password logins only grant admin for ADMIN_PASSWORD_SESSION_HOURS; then sign in again.
    isAdmin:
      user.role === "ADMIN" &&
      !suspended &&
      (session?.method !== "admin-login" || now.getTime() - (session.loginAt ?? 0) < ADMIN_PASSWORD_SESSION_HOURS * 3_600_000),
    onboarded,
    proExpiresAt,
    daysLeft,
    showRenewal: daysLeft !== null && daysLeft <= RENEWAL_REMINDER_DAYS,
  };
});

// Who gets what:
// - Everyone, signed in or not, reads every published article in full.
// - Anyone signed in (and onboarded) without a membership is a contributor: they write and publish their own articles.
// - Paid members, once an admin verifies their payment, get the whole app (comments, feed, directory, messages, concierge) and can write too.
// - Admins manage everything.

/** Anyone can install the app, but only admin-verified members (and admins) can open it. */
export function canOpenApp(viewer: Viewer | null) {
  return !!viewer && (viewer.plan === "PRO" || viewer.isAdmin);
}

/** Viewer can use member features (comments, feed, directory) in this field. */
export function canUsePro(viewer: Viewer | null, fieldId: string) {
  if (!viewer) return false;
  return viewer.plan === "PRO" && viewer.onboarded && (viewer.staff || viewer.user.fieldId === fieldId);
}

/** Prisma filter for field-scoped member content (discussion, directory): admins see every field. */
export function memberFieldWhere(viewer: Viewer): { fieldId?: string } {
  return viewer.staff ? {} : { fieldId: viewer.user.fieldId! };
}

/** When the viewer's visible history begins (lib/visibility.ts): their joinedAt, or null for admins. */
export function visibleSince(viewer: Pick<Viewer, "user">): Date | null {
  return userSince(viewer.user);
}

export { sinceWhere, userSince };

// ---- Page guards (redirect or 404) ----

export async function requireViewer() {
  const viewer = await getViewer();
  if (!viewer) redirect("/signin");
  if (viewer.suspended) redirect("/signin?error=suspended");
  return viewer;
}

export async function requireOnboarded() {
  const viewer = await requireViewer();
  if (!viewer.onboarded) redirect("/onboarding");
  return viewer;
}

export async function requirePro() {
  const viewer = await requireOnboarded();
  if (viewer.plan !== "PRO") redirect("/dashboard");
  return viewer;
}

/**
 * Guard for every screen of the installed app. Anyone not verified as a member goes to
 * /app/locked, where the app layout shows the gate, before the screen loads any data.
 */
export async function requireAppAccess() {
  const viewer = await getViewer();
  if (!viewer || !canOpenApp(viewer)) redirect("/app/locked");
  return viewer;
}

/** Contributors, members and admins: anyone signed in and onboarded can write articles. */
export async function requireContributor() {
  return requireOnboarded();
}

export async function requireAdmin() {
  const viewer = await getViewer();
  // Signed out (or the session has ended): sign in at the admin login page, which is public anyway.
  if (!viewer) redirect("/admin-login");
  // An admin account whose 8-hour admin sign-in has run out signs in again.
  if (!viewer.isAdmin && viewer.user.role === "ADMIN" && !viewer.suspended) redirect("/admin-login");
  // Signed-in members who aren't admins: 404, so the admin panel is not advertised to them.
  if (!viewer?.isAdmin) notFound();
  return viewer;
}

// ---- Action guards (throw; actions turn these into error messages) ----

export class AccessError extends Error {}

export async function assertViewer() {
  const viewer = await getViewer();
  if (!viewer || viewer.suspended) throw new AccessError("Please sign in again.");
  return viewer;
}

export async function assertOnboarded() {
  const viewer = await assertViewer();
  if (!viewer.onboarded) throw new AccessError("Please finish onboarding first.");
  return viewer;
}

export async function assertPro() {
  const viewer = await assertOnboarded();
  if (viewer.plan !== "PRO") throw new AccessError("This needs an active membership.");
  return viewer;
}

export async function assertContributor() {
  return assertOnboarded();
}

export async function assertAdmin() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) throw new AccessError("You don't have access to this.");
  return viewer;
}

/** User ids the viewer has blocked or been blocked by; their Pro content is hidden both ways. */
export async function hiddenUserIds(userId: string) {
  const blocks = await db.userBlock.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
  });
  return blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId));
}
