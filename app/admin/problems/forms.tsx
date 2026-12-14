"use client";

import { useActionState } from "react";
import { resolveProblem } from "@/app/actions/problems";
import { FormMessage, PendingButton } from "@/components/forms";
import type { ActionState } from "@/lib/validation";

/** Resolve with an optional note to the member, or open a resolved report again. */
export function ResolveProblemForm({ id, resolved }: { id: string; resolved: boolean }) {
  const [state, action, pending] = useActionState(resolveProblem, {} as ActionState);
  if (resolved) {
    return (
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="reopen" value="1" />
        <PendingButton pending={pending} pendingLabel="…" className="btn btn-sm btn-alt">
          Open again
        </PendingButton>
        <FormMessage state={state} />
      </form>
    );
  }
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <label className="block">
        <span className="text-sm text-mute">Note to the member (optional)</span>
        <textarea name="note" rows={2} maxLength={1000} placeholder="e.g. Fixed now: please try again." className="input mt-1 w-full" />
      </label>
      <PendingButton pending={pending} pendingLabel="Saving…" className="btn btn-sm">
        Mark resolved
      </PendingButton>
      <FormMessage state={state} />
    </form>
  );
}
