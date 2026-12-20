import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { browseCities } from "@/config/places";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { EVENT_KINDS, toNepalInput } from "@/lib/events";
import { photoUrl } from "@/lib/photo";
import { DeleteEventButton, EventForm, type EventValues } from "../form";

/** Edits an event, or creates one when the id is "new". Shows who's going. */
export default async function EditEvent({ params }: PageProps<"/admin/events/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const event =
    id === "new"
      ? null
      : await db.event.findUnique({
          where: { id },
          include: { rsvps: { orderBy: { createdAt: "asc" }, include: { user: { select: { id: true, name: true, image: true, photoUpdatedAt: true, city: true } } } } },
        });
  if (id !== "new" && !event) notFound();

  // Places an event can be held at: our listed places (members' and Authority's picks), plus the one it's at now.
  const places = await db.place.findMany({
    where: {
      OR: [
        { deletedAt: null, isHidden: false, status: "published", OR: [{ addedById: { not: null } }, { isFeatured: true }] },
        ...(event?.placeId ? [{ id: event.placeId }] : []),
      ],
    },
    orderBy: [{ city: "asc" }, { name: "asc" }],
    take: 1000,
    select: { id: true, name: true, city: true, typeLabel: true },
  });

  const values: EventValues = event
    ? {
        id: event.id,
        kind: event.kind,
        title: event.title,
        description: event.description,
        venue: event.venue,
        city: event.city,
        placeId: event.placeId ?? "",
        startsAt: toNepalInput(event.startsAt),
        endsAt: toNepalInput(event.endsAt),
        capacity: event.capacity ? String(event.capacity) : "",
        published: event.published,
      }
    : { kind: "DINNER", title: "", description: "", venue: "", city: "", placeId: "", startsAt: "", endsAt: "", capacity: "", published: true };

  return (
    <div className="max-w-3xl">
      <Link href="/admin/events" className="adm-back">
        <svg aria-hidden viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="m12 5-5 5 5 5" />
        </svg>
        All events
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="pay-eyebrow">{event ? `Edit ${EVENT_KINDS[event.kind].label.toLowerCase()}` : "New event"}</p>
          <h1 className="mt-1">{event ? event.title : "Add a dinner, launch or meet-up"}</h1>
          <p className="mt-1 text-mute">Members see published events on the calendar under Connect → Events.</p>
        </div>
        {event && (
          <div className="flex items-center gap-3">
            <Link href={`/app/events/${event.id}`} className="btn-ghost">
              View in app
            </Link>
            <DeleteEventButton id={event.id} title={event.title} className="sh-remove" />
          </div>
        )}
      </div>

      <section className="card mt-6 off-form">
        <EventForm values={values} cities={browseCities} places={places} />
      </section>

      {event && (
        <section className="card mt-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[1.125rem] font-medium">Going</h2>
            <span className="text-sm text-mute tabular-nums">
              {event.rsvps.length}
              {event.capacity ? ` of ${event.capacity} places` : ""}
            </span>
          </div>
          {event.rsvps.length === 0 ? (
            <p className="mt-3 text-mute">No one yet.</p>
          ) : (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {event.rsvps.map((r) => (
                <li key={r.userId}>
                  <Link href={`/admin/members/${r.user.id}`} className="flex items-center gap-3 rounded-lg p-2 hover:bg-gold-pale/40">
                    <Avatar name={r.user.name} image={photoUrl(r.user)} size={36} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{r.user.name ?? "—"}</span>
                      <span className="block truncate text-xs text-mute">{r.user.city}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
