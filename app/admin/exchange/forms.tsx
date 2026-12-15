"use client";

import { useActionState, useState } from "react";
import { approveExchangePost, rejectExchangePost, resolveExchangeReport } from "@/app/actions/admin-exchange";
import { FieldError, FormMessage, PendingButton, SubmitButton } from "@/components/forms";
import type { ActionState } from "@/lib/validation";

const initial: ActionState = {};

/** Approve, or reject with a reason the member sees. Both results pop up (admin toasts). */
export function ReviewExchangeForms({ postId }: { postId: string }) {
  const [approved, approve, approving] = useActionState(approveExchangePost, initial);
  const [rejected, reject, rejecting] = useActionState(rejectExchangePost, initial);
  const [rejectOpen, setRejectOpen] = useState(false);
  if (approved.ok) return <FormMessage state={approved} />;
  if (rejected.ok) return <FormMessage state={rejected} />;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <form action={approve}>
          <input type="hidden" name="postId" value={postId} />
          <PendingButton pending={approving} pendingLabel="Approving…" className="btn btn-sm">
            Approve
          </PendingButton>
        </form>
        <button type="button" className="btn btn-sm btn-alt" aria-expanded={rejectOpen} onClick={() => setRejectOpen((o) => !o)}>
          Reject…
        </button>
      </div>
      <FormMessage state={approved} />
      {rejectOpen && (
        <form action={reject} className="space-y-2">
          <input type="hidden" name="postId" value={postId} />
          <label className="block">
            <span className="text-sm text-mute">Reason (the member sees this)</span>
            <textarea
              name="reason"
              required
              rows={2}
              maxLength={300}
              placeholder="e.g. Please describe what you're looking for, not a sales offer."
              className="input mt-1 w-full"
              aria-invalid={!!rejected.errors?.reason || undefined}
            />
          </label>
          <FieldError id={`rej-${postId}`} message={rejected.errors?.reason} />
          <PendingButton pending={rejecting} pendingLabel="Rejecting…" className="btn btn-sm btn-alt">
            Reject with this reason
          </PendingButton>
          <FormMessage state={rejected} />
        </form>
      )}
    </div>
  );
}

/** A report: take the post down / end the request, or dismiss. */
export function ResolveExchangeReportForm({ reportId, isPost }: { reportId: string; isPost: boolean }) {
  const [state, action] = useActionState(resolveExchangeReport, initial);
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="flex flex-wrap gap-2">
      <input type="hidden" name="reportId" value={reportId} />
      <SubmitButton name="action" value="remove" className="btn btn-sm">
        {isPost ? "Take the post down" : "End the request"}
      </SubmitButton>
      <SubmitButton name="action" value="dismiss" className="btn btn-sm btn-alt">
        Dismiss
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
