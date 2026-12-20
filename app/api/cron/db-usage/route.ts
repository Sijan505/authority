import { checkDbStorage } from "@/lib/db-usage";
import { processJoinNotices } from "@/lib/join-notice";
import { sendRenewalReminders } from "@/lib/renewal-reminder";

/**
 * Daily storage check (vercel.json "crons"): raises an alert on the admin Problems page when the
 * database passes 70%, 85% or 95% of its allowance. With CRON_SECRET set in the project, only
 * Vercel's scheduler (which sends it) may run it. Without one, anyone may, which is harmless:
 * the check only reads sizes, never raises the same alert twice, and answers only "ok".
 *
 * Also the safety net for "new member joined" notifications (lib/join-notice.ts): sends any still
 * waiting in the queue, in case no one opened the app since they were queued.
 *
 * And the automatic renewal reminder (lib/renewal-reminder.ts): members whose membership ends
 * within 3 days are told once. Safe to run again: no member is reminded twice for the same end date.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`)
    return new Response("Unauthorized", { status: 401 });
  await checkDbStorage();
  await processJoinNotices().catch((err) => console.error("[cron] join notices", err));
  await sendRenewalReminders().catch((err) => console.error("[cron] renewal reminders", err));
  return Response.json({ ok: true });
}
