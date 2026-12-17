import { getViewer } from "@/lib/access";
import { COLLAB_CATEGORIES, COLLAB_SECTIONS, collabStage, sectionOf, formatDeadline, isCollabCategory } from "@/lib/brand-collabs";
import { db } from "@/lib/db";

/** A CSV cell: quoted, and never read as a formula by a spreadsheet. */
const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
const csv = (rows: unknown[][]) => "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
const stamp = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Kathmandu" });

/** Admin: every collab with its interest count, or (?c=id) one collab's interested members. */
export async function GET(req: Request) {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return new Response("Not found", { status: 404 });
  const id = new URL(req.url).searchParams.get("c");
  const headers = (name: string) => ({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${name}"`,
    "Cache-Control": "private, no-store",
  });

  if (id) {
    const c = await db.brandCollab.findUnique({
      where: { id },
      include: { interests: { orderBy: { createdAt: "asc" }, include: { user: { select: { name: true, username: true, city: true, field: { select: { name: true } } } } } } },
    });
    if (!c) return new Response("Not found", { status: 404 });
    const rows = [
      ["Member", "Username", "Field", "City", "Note", "Interested at"],
      ...c.interests.map((i) => [i.user.name, i.user.username, i.user.field?.name, i.user.city, i.note, stamp(i.createdAt)]),
    ];
    const slug = c.brand.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "collab";
    return new Response(csv(rows), { headers: headers(`brand-collab-${slug}.csv`) });
  }

  const all = await db.brandCollab.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { interests: true, viewers: true } } } });
  const now = new Date();
  const rows = [
    ["Brand", "Title", "Section", "Type", "Offer", "City", "Status", "Shown to", "Apply by", "Interested", "Posted"],
    ...all.map((c) => [
      c.brand,
      c.title,
      COLLAB_SECTIONS[sectionOf(c.section)].name,
      isCollabCategory(c.category) ? COLLAB_CATEGORIES[c.category].label : c.category,
      [c.offer, c.offerNote].filter(Boolean).join(" · "),
      c.city,
      { draft: "Draft", open: "Live", closed: "Closed" }[collabStage(c, now)],
      c.audience === "all" ? "All members" : `Listed (${c._count.viewers})`,
      c.deadline ? formatDeadline(c.deadline) : "",
      c._count.interests,
      stamp(c.createdAt),
    ]),
  ];
  return new Response(csv(rows), { headers: headers("brand-collabs.csv") });
}
