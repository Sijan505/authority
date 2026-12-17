import "server-only";
import { db } from "@/lib/db";

export const ACTIVITY_LIMIT = 50;

export type ActivityEntry = { id: string; at: string; time: string; admin: string; text: string };

// What each logged action reads as in the activity panel.
const LABELS: Record<string, string> = {
  "article.create": "Created article",
  "article.update": "Saved article",
  "article.publish": "Published article",
  "article.unpublish": "Unpublished article",
  "article.delete": "Deleted article",
  "offer.create": "Added offer",
  "offer.update": "Saved offer",
  "offer.delete": "Deleted offer",
  "event.create": "Created event",
  "event.update": "Saved event",
  "event.delete": "Deleted event",
  "payment.verify": "Verified a payment",
  "payment.reject": "Rejected a payment",
  "member.create_login": "Created an app login",
  "member.reset_code": "Set a new login code",
  "member.remove_login": "Removed an app login",
  "member.update_profile": "Updated a member's profile",
  "member.change_field": "Changed a member's field",
  "member.change_package": "Changed a member's package",
  "member.change_membership_end": "Changed a membership end date",
  "member.grant_membership": "Granted a membership",
  "member.end_membership": "Ended a membership",
  "member.suspend": "Suspended a member",
  "member.reinstate": "Reinstated a member",
  "member.remove_photo": "Removed a member's photo",
  "member.reset_card_code": "Reset a member's card QR code",
  "member.delete": "Removed a member",
  "moderation.suspend": "Suspended a member (moderation)",
  "group.remove_message": "Removed a group message",
  "place.feature": "Featured a place",
  "place.unfeature": "Unfeatured a place",
  "place.hide": "Hid a place",
  "place.unhide": "Showed a hidden place",
  "place.note": "Edited a place note",
  "place.reorder": "Reordered places",
  "place.starter": "Changed starter places",
  "place.sync": "Refreshed places",
  "place.approve": "Approved a member's place",
  "place.reject": "Turned down a member's place",
  "place.edit": "Edited a member's place",
  "place.remove": "Removed a place",
  "shareholder.create": "Added shareholder",
  "shareholder.update": "Updated shareholder",
  "shareholder.delete": "Removed shareholder",
  "revenue.finalize": "Finalised a revenue month",
  "revenue.reopen": "Reopened a revenue month",
  "concierge.reply": "Replied to a request",
  "concierge.edit_request": "Edited a request",
  "concierge.delete_request": "Deleted a request",
  "concierge.edit_message": "Edited a request message",
  "concierge.delete_message": "Deleted a request message",
  "exchange.approve": "Approved an Exchange post",
  "exchange.reject": "Rejected an Exchange post",
  "exchange.remove": "Took down an Exchange post",
  "exchange.dismiss_report": "Dismissed an Exchange report",
  "problem.resolve": "Resolved a problem report",
  "problem.reopen": "Reopened a problem report",
  "backup.download": "Downloaded a database backup",
};

// Sign-ins, and things an admin does as a member, are not admin updates.
const SKIP = ["admin.password_login", "member.code_login", "problem.create", "place.submit", "review.place.save", "review.event.save"];

function humanize(action: string) {
  const s = action.replace(/[._]/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function subject(details: unknown): string | null {
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  const d = details as Record<string, unknown>;
  for (const k of ["title", "name"]) if (typeof d[k] === "string" && d[k]) return `“${d[k]}”`;
  if (typeof d.username === "string") return `@${d.username}`;
  const u = d.username as { to?: unknown } | undefined;
  if (u && typeof u.to === "string") return `@${u.to}`;
  return null;
}

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kathmandu",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** The last 50 changes made by admins, newest first, with times in Nepal. */
export async function recentAdminActivity(): Promise<ActivityEntry[]> {
  const rows = await db.auditLog.findMany({
    where: { action: { notIn: SKIP }, actor: { role: "ADMIN" } },
    orderBy: { createdAt: "desc" },
    take: ACTIVITY_LIMIT,
    select: { id: true, action: true, details: true, createdAt: true, actor: { select: { name: true, username: true, email: true } } },
  });
  return rows.map((r) => {
    const what = subject(r.details);
    return {
      id: r.id,
      at: r.createdAt.toISOString(),
      time: timeFormat.format(r.createdAt),
      admin: r.actor?.name || r.actor?.username || "Admin",
      text: `${LABELS[r.action] ?? humanize(r.action)}${what ? ` ${what}` : ""}`,
    };
  });
}
