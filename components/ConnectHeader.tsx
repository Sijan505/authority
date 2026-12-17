import { SocialSwitch } from "@/components/SocialSwitch";
import { copy } from "@/content/copy";

/** The top of the Connect screens: wordmark and an action, a large title, an optional count line, and the switch. */
export function ConnectHeader({
  title,
  sub,
  active,
  userId,
  action,
}: {
  title: string;
  sub?: string;
  active: "messages" | "members" | "events";
  userId?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="pt-[env(safe-area-inset-top)]">
      <div className="mx-auto max-w-xl px-4">
        <div className="flex h-14 items-center justify-between pt-2">
          <p className="font-serif text-[1rem] tracking-[0.24em]">
            {copy.brand.wordmark} <span className="text-tika">★</span>
          </p>
          {action}
        </div>
        <h1 className="pt-2 !font-sans text-[1.75rem] leading-tight !font-bold tracking-[-0.02em]">{title}</h1>
        {sub && <p className="pt-0.5 text-[0.875rem] text-mute">{sub}</p>}
        <SocialSwitch active={active} userId={userId} />
      </div>
    </header>
  );
}

/** A round icon button for the Connect app bar. */
export function BarIcon({ d, label }: { d: string; label: string }) {
  return (
    <>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={d} />
      </svg>
      <span className="sr-only">{label}</span>
    </>
  );
}

/** An uppercase section heading with an optional link on the right. */
export function SectionHead({ id, title, link }: { id?: string; title: string; link?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between pt-[22px] pb-2">
      <h2 id={id} className="!font-sans text-[0.8125rem] !font-bold tracking-[0.02em] text-mute uppercase">
        {title}
      </h2>
      {link}
    </div>
  );
}

export const barIconClass = "relative grid h-11 w-11 place-items-center rounded-xl text-ink hover:bg-gold-pale/50";
export const listClass = "overflow-hidden rounded-[14px] bg-paper shadow-[0_0_0_0.5px_var(--color-line)] [&>li+li]:border-t-[0.5px] [&>li+li]:border-line";
export const sectionLinkClass = "text-[0.8125rem] font-semibold text-tika hover:underline";
