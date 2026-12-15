import { requireAdmin } from "@/lib/access";
import { audit } from "@/lib/audit";
import { pdfBackupStream } from "@/lib/backup";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/site-url";

export const maxDuration = 300;

/** Admin → Backup: every record as a PDF to read or print. */
export async function GET() {
  const admin = await requireAdmin();
  await audit(db, {
    actorId: admin.user.id,
    action: "backup.download",
    targetType: "database",
    targetId: "pdf",
  });
  const day = new Date().toISOString().slice(0, 10);
  return new Response(
    pdfBackupStream({
      site: siteUrl(),
      by: admin.user.name ?? admin.user.username ?? "an admin",
    }),
    {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="authority-backup-${day}.pdf"`,
        "Cache-Control": "no-store",
      },
    },
  );
}
