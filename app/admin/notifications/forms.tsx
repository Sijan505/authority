"use client";

import { useActionState } from "react";
import { sendTestJoinNoticeAction } from "@/app/actions/join-notice";
import { FormMessage, PendingButton } from "@/components/forms";
import { joinNotice } from "@/content/join-notice";
import type { ActionState } from "@/lib/validation";

const t = joinNotice.admin;

/** "Send test notification": to the admin's own devices; the result shows as the admin popup. */
export function TestNoticeForm() {
  const [state, action, pending] = useActionState(sendTestJoinNoticeAction, {} as ActionState);
  return (
    <form action={action}>
      <PendingButton pending={pending} pendingLabel={t.testing} className="btn btn-sm">
        {t.test}
      </PendingButton>
      <FormMessage state={state} />
    </form>
  );
}
