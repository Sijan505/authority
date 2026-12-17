import Link from "next/link";
import { copy } from "@/content/copy";
import { socialCounts } from "@/lib/social";


/**
 * Messages, Members and Events share one tab in the app (Connect). This switch sits under each
 * screen's title and moves between them, each side carrying its own count (unread, requests).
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
    <nav aria-label={copy.app.tabs.connect} className="mt-3.5 grid grid-cols-3 rounded-[11px] bg-gold-pale/70 p-[3px]">
      {items.map((it) => {
        const on = it.key === active;
        return (
          <Link
            key={it.key}
            href={it.href}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-9 items-center justify-center gap-1.5 rounded-[9px] px-1 text-[0.8125rem] font-semibold transition-all ${
              on ? "bg-paper text-ink shadow-[0_1px_2px_rgb(46_18_9/0.08),0_0_0_0.5px_rgb(46_18_9/0.05)]" : "text-mute hover:text-ink"
            }`}
          >
            {it.label}
            {it.n > 0 && (
              <span className={`grid h-[18px] min-w-[18px] place-items-center rounded-full px-[5px] text-[0.6875rem] font-bold text-white ${on ? "bg-tika" : "bg-mute/50"}`}>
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
