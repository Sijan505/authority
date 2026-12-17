"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { respond } from "@/app/actions/social";
import type { ActionState } from "@/lib/validation";

/** The back arrow: back where the member came from, or Home. */
export function BackArrow() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/app"))}
      aria-label="Back"
      className="-ml-2 grid h-10 w-10 place-items-center rounded-full hover:bg-[#b07a14]/10"
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </button>
  );
}

/** "Accept" on a connection request row. The row then says "You and X are now connected." */
export function AcceptRequest({ connectionId, name, className }: { connectionId: string; name: string; className?: string }) {
  const [state, action, pending] = useActionState(respond, {} as ActionState);
  return (
    <form action={action} className="shrink-0">
      <input type="hidden" name="connectionId" value={connectionId} />
      <input type="hidden" name="decision" value="accept" />
      <button type="submit" disabled={pending} aria-label={`Accept ${name}'s request`} className={className ?? "rounded-lg bg-[#b07a14] px-4 py-1.5 text-[0.8125rem] font-medium text-[#fcfbf0] disabled:opacity-60"}>
        {pending ? "…" : "Accept"}
      </button>
      {state.message && !state.ok && <span className="sr-only" role="alert">{state.message}</span>}
    </form>
  );
}
