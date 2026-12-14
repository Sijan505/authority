"use client";

import { useActionState } from "react";
import { updateCity } from "@/app/actions/profile";
import { CitySelect } from "@/components/CitySelect";
import { FormMessage, SubmitButton } from "@/components/forms";
import type { ActionState } from "@/lib/validation";

const initial: ActionState = {};

/** Account → Your city: any city in Nepal. Gaas, Baas and Kapas show its places if it has a guide, else let the member choose one. */
export function CityForm({ city, labels }: { city: string | null; labels: { city: string; save: string } }) {
  const [state, action] = useActionState(updateCity, initial);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="min-w-40 flex-1 text-sm text-mute">
        {labels.city}
        <CitySelect defaultValue={city} placeholder={city ? undefined : "—"} required className="ig-input mt-1.5 block w-full rounded-xl px-3.5 py-2.5 text-base" />
      </label>
      <SubmitButton className="btn btn-sm !rounded-full">{labels.save}</SubmitButton>
      <div className="w-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
