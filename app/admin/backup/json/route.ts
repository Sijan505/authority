import { requireAdmin } from "@/lib/access";
import { audit } from "@/lib/audit";
import { jsonBackupStream } from "@/lib/backup";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site-url";

export const maxDuration = 300;

/** Admin → Backup: the complete, restorable backup (scripts/restore-backup.ts loads it). */
export async function GET() {
  const admin = await requireAdmin();
  await audit(db, {
    actorId: admin.user.id,
    action: "backup.download",
    targetType: "database",
    targetId: "json",
  });
  const day = new Date().toISOString().slice(0, 10);
  return new Response(
    jsonBackupStream({
      site: siteUrl(),
      by: admin.user.name ?? admin.user.username ?? "an admin",
    }),
    {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="authority-backup-${day}.json"`,
        "Cache-Control": "no-store",
      },
    },
  );
}
