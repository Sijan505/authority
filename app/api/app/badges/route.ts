import { getViewer } from "@/lib/access";
import { checkJoinNotices } from "@/lib/join-notice";
import { memberField } from "@/lib/queries";
import { socialCounts } from "@/lib/social";

/**
 * Unread messages, pending requests and unread notifications, for the app's tab badges, and the
 * member's own field, which names the Fields tab.
 */
export async function GET() {
  const viewer = await getViewer();
  const active = viewer && !viewer.suspended;
  // Sends any grouped "new member joined" notifications whose wait is over (after this response).
  if (active) checkJoinNotices();
  const [counts, field] = active
    ? await Promise.all([socialCounts(viewer.user.id), memberField(viewer.user)])
    : [{ messages: 0, requests: 0, notifications: 0 }, null];
  return Response.json({ ...counts, field, signedIn: !!active }, { headers: { "Cache-Control": "private, no-store" } });
}
