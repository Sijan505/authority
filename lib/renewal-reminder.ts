import "server-only";
import { RENEW_LINK, broadcastTemplates, collabText } from "@/content/brand-collabs";
import { broadcastText, fillRenewal } from "@/lib/brand-collabs";
import { db } from "@/lib/db";
import { endingWithin } from "@/lib/membership";
import { notify } from "@/lib/notify";

/** How many days before a membership ends the automatic reminder goes out. */
export const RENEWAL_REMINDER_DAYS = 3;

const renewal = broadcastTemplates.find((t) => t.id === "renewal")!;

/**
 * The automatic renewal reminder, run once a day (app/api/cron/db-usage): every active member whose
 * membership ends within 3 days gets the "Renewal reminder" message, in the app and on their phone,
 * with their own {left} and {date}. Once per membership: a member who already had a renewal
 * notice (automatic or sent by an admin) in the days before this end date isn't sent another, so
 * running it twice never sends twice. Members who have renewed are left out (lib/membership.ts).
 * Each day's sends are logged with the admin's notifications, as "Automatic".
 */
export async function sendRenewalReminders(now = new Date()) {
  const due = await endingWithin(RENEWAL_REMINDER_DAYS, now);
  if (!due.length) return { sent: 0, failed: 0 };

  // Already reminded for this end date: a renewal notice since a few days before the window opened.
  const already = await db.notification.findMany({
    where: {
      userId: { in: due.map((d) => d.id) },
      type: "admin.message",
      link: RENEW_LINK,
      createdAt: { gte: new Date(Math.min(...due.map((d) => d.endsAt.getTime())) - (RENEWAL_REMINDER_DAYS + 2) * 86_400_000) },
    },
    select: { userId: true, createdAt: true },
  });
  const todo = due.filter((d) => !already.some((n) => n.userId === d.id && n.createdAt.getTime() >= d.endsAt.getTime() - (RENEWAL_REMINDER_DAYS + 2) * 86_400_000));
  if (!todo.length) return { sent: 0, failed: 0 };

  let sent = 0;
  let failed = 0;
  for (const m of todo) {
    const body = broadcastText(fillRenewal(renewal.title, m.endsAt, now), fillRenewal(renewal.text, m.endsAt, now));
    try {
      await notify(m.id, { type: "admin.message", title: collabText.broadcast.pushTitle, text: body, preview: body, link: RENEW_LINK });
      sent++;
    } catch (err) {
      failed++;
      console.error("[renewal reminder]", err);
    }
  }

  await db.adminBroadcast
    .create({
      data: {
        title: renewal.title,
        text: renewal.text,
        link: RENEW_LINK,
        audience: `auto:${RENEWAL_REMINDER_DAYS}`,
        recipients: sent + failed,
        failed,
        status: "sent",
      },
    })
    .catch((err) => console.error("[renewal reminder] log", err));
  return { sent, failed };
}
