import Link from "next/link";
import { notFound } from "next/navigation";
import { setBrandCollabStatus } from "@/app/actions/brand-collabs";
import { Avatar } from "@/components/Avatar";
import { browseCities } from "@/config/places";
import { collabText } from "@/content/brand-collabs";
import { requireAdmin } from "@/lib/access";
import { deadlineToInput, isCollabCategory } from "@/lib/brand-collabs";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photo";
import { CollabForm, DeleteCollabButton, type CollabValues } from "../form";

const t = collabText.admin;
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kathmandu" });

/** Edits a brand collab, or creates one when the id is "new". Lists the members interested. */
export default async function EditBrandCollab({ params }: PageProps<"/admin/brand-collabs/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const collab =
    id === "new"
      ? null
      : await db.brandCollab.findUnique({
          where: { id },
          include: {
            interests: {
              orderBy: { createdAt: "asc" },
              include: { user: { select: { id: true, name: true, image: true, photoUpdatedAt: true, city: true, field: { select: { name: true } } } } },
            },
          },
        });
  if (id !== "new" && !collab) notFound();

  const values: CollabValues = collab
    ? {
        id: collab.id,
        brand: collab.brand,
        title: collab.title,
        details: collab.details,
        category: isCollabCategory(collab.category) ? collab.category : "styling",
        city: collab.city,
        deadline: deadlineToInput(collab.deadline),
        status: collab.status === "closed" ? "closed" : "open",
        photo: collab.photoPath ? `/api/brand-collab-photo/${collab.id}?v=${collab.updatedAt.getTime()}` : null,
      }
    : { brand: "", title: "", details: "", category: "styling", city: "", deadline: "", status: "open", photo: null };

  return (
    <div className="max-w-3xl">
      <Link href="/admin/brand-collabs" className="adm-back">
        <svg aria-hidden viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="m12 5-5 5 5 5" />
        </svg>
        {t.back}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">{collab ? t.edit : t.new}</p>
          <h1 className="mt-1">{collab ? `${collab.brand} · ${collab.title}` : t.heading}</h1>
        </div>
        {collab && (
          <div className="flex flex-wrap items-center gap-3">
            <Link href={`/app/brand-collabs/${collab.id}`} className="btn-ghost">
              {t.viewInApp}
            </Link>
            <form action={setBrandCollabStatus}>
              <input type="hidden" name="id" value={collab.id} />
              <input type="hidden" name="status" value={collab.status === "closed" ? "open" : "closed"} />
              <button type="submit" className="btn-ghost">
                {collab.status === "closed" ? t.reopen : t.close}
              </button>
            </form>
            <DeleteCollabButton id={collab.id} title={collab.title} className="sh-remove" />
          </div>
        )}
      </div>

      {collab && (
        <section className="card mt-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[1.125rem] font-medium">{t.interested}</h2>
            <span className="text-sm text-mute tabular-nums">{collab.interests.length}</span>
          </div>
          {collab.interests.length === 0 ? (
            <p className="mt-3 text-mute">{t.noOne}</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {collab.interests.map((i) => (
                <li key={i.id} className="flex items-start gap-3 py-3">
                  <Link href={`/admin/members/${i.user.id}`} className="shrink-0">
                    <Avatar name={i.user.name} image={photoUrl(i.user)} size={40} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/members/${i.user.id}`} className="font-medium hover:underline">
                      {i.user.name ?? "—"}
                    </Link>
                    <p className="text-xs text-mute">{[i.user.field?.name, i.user.city, when.format(i.createdAt)].filter(Boolean).join(" · ")}</p>
                    {i.note && <p className="mt-1.5 text-sm whitespace-pre-line text-ink/90">{i.note}</p>}
                  </div>
                  <Link href={`/app/messages/${i.user.id}`} className="btn-ghost shrink-0 text-sm">
                    {t.message}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="card mt-6 off-form">
        <CollabForm values={values} cities={browseCities} />
      </section>
    </div>
  );
}
