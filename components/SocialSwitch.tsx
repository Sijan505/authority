import Link from "next/link";
import { copy } from "@/content/copy";
import { socialCounts } from "@/lib/social";

const icons = {
  messages: <path d="M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3z" />,
  members: (
    <>
      <circle cx="9" cy="9" r="3" />
      <path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5M15.5 6.2a3 3 0 0 1 0 5.6M17.5 14.8c1.6.6 2.6 2 3 4.2" />
    </>
  ),
  events: <path d="M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4.5M15.5 4v4.5" />,
};

/**
 * Messages, Members and Events share one tab in the app (Connect). This switch sits in the header of
 * both screens and moves between them, each side carrying its own count (unread, requests).
 */
export async function SocialSwitch({ active, userId }: { active: "messages" | "members" | "events"; userId?: string }) {
  const t = copy.social;
  const counts = userId ? await socialCounts(userId) : { messages: 0, requests: 0 };
  const items = [
    { key: "messages" as const, href: "/app/messages", label: t.messages, n: counts.messages },
    { key: "members" as const, href: "/app/members", label: t.members, n: counts.requests },
    { key: "events" as const, href: "/app/events", label: copy.events.tab, n: 0 },
  ];

  return (
    <nav aria-label={copy.app.tabs.connect} className="mt-5 grid grid-cols-3 gap-1 rounded-2xl border border-line bg-gold-pale/60 p-1">
      {items.map((it) => {
        const on = it.key === active;
        return (
          <Link
            key={it.key}
            href={it.href}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-1 text-[0.875rem] transition-all ${
              on ? "bg-paper font-medium text-ink shadow-sm ring-1 ring-line" : "text-mute hover:text-ink"
            }`}
          >
            <svg viewBox="0 0 24 24" className={`h-[18px] w-[18px] ${on ? "text-tika" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {icons[it.key]}
            </svg>
            {it.label}
            {it.n > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.6875rem] font-semibold text-ink">
                {it.n > 9 ? "9+" : it.n}
                <span className="sr-only"> new</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
