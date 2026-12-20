"use client";

import { useActionState } from "react";
import { adminBulkMembershipEnd } from "@/app/actions/admin-members";
import { FieldError, FormMessage, SubmitButton } from "@/components/forms";
import type { ActionState } from "@/lib/validation";

type Row = { id: string; name: string; username: string; until: string; paid: boolean };

/** Pick a date and the members to keep; every other current membership ends on that date. */
export function BulkEndForm({ rows, defaultUntil }: { rows: Row[]; defaultUntil: string }) {
  const [state, action] = useActionState(adminBulkMembershipEnd, {} as ActionState);
  return (
    <form
      action={action}
      className="space-y-5"
      onSubmit={(ev) => {
        const form = ev.currentTarget;
        const keep = form.querySelectorAll("input[name=keep]:checked").length;
        const date = (form.elements.namedItem("until") as HTMLInputElement).value;
        if (!window.confirm(`End ${rows.length - keep} membership(s) on ${date}? ${keep} ticked member(s) keep theirs. Members who lose membership lose app access after that day.`)) ev.preventDefault();
      }}
    >
      <label className="block max-w-xs">
        <span className="text-sm text-mute">Memberships end on</span>
        <input type="date" name="until" defaultValue={defaultUntil} required className="input mt-1" />
        <FieldError id="e-until" message={state.errors?.until} />
      </label>

      <fieldset>
        <legend className="text-sm text-mute">Tick the members who keep their membership as it is</legend>
        <ul className="ed-card mt-2 divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
                <input type="checkbox" name="keep" value={r.id} defaultChecked={r.paid} className="h-4 w-4" />
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{r.name}</span> {r.username && <span className="text-mute">@{r.username}</span>}
                  {r.paid && <span className="ml-2 rounded-full bg-[#e3efe3] px-2 py-0.5 text-[0.75rem] text-[#2f6b3a]">Paid</span>}
                </span>
                <span className="shrink-0 text-[0.8125rem] text-mute">until {r.until}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <SubmitButton className="btn">End the others&apos; memberships on this date</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
