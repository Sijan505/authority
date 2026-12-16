"use client";

import { useActionState, useState } from "react";
import { updateBio } from "@/app/actions/profile";
import { FormMessage, SubmitButton } from "@/components/forms";
import { BIO_MAX } from "@/config/site";
import type { ActionState } from "@/lib/validation";

const initial: ActionState = {};

/** Account → About you: the few lines shown under "About" on the member's profile. */
export function BioForm({ bio, labels }: { bio: string | null; labels: { heading: string; placeholder: string; save: string } }) {
  const [state, action] = useActionState(updateBio, initial);
  const [length, setLength] = useState(bio?.length ?? 0);
  return (
    <form action={action}>
      <label htmlFor="bio" className="sr-only">
        {labels.heading}
      </label>
      <textarea
        id="bio"
        name="bio"
        rows={4}
        maxLength={BIO_MAX}
        defaultValue={bio ?? ""}
        placeholder={labels.placeholder}
        onChange={(e) => setLength(e.target.value.length)}
        className="ig-input block w-full resize-y rounded-xl px-3.5 py-2.5 text-base"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-[0.75rem] text-mute tabular-nums">
          {length} / {BIO_MAX}
        </span>
        <SubmitButton className="btn btn-sm !rounded-full">{labels.save}</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
