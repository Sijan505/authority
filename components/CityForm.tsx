"use client";

import { useActionState } from "react";
import { updateCity } from "@/app/actions/profile";
import { FormMessage, SubmitButton } from "@/components/forms";
import type { ActionState } from "@/lib/validation";

const initial: ActionState = {};

/** Account → Your city: the city Gaas, Baas and Kapas show places in. */
export function CityForm({ city, cities, labels }: { city: string | null; cities: readonly string[]; labels: { city: string; save: string } }) {
  const [state, action] = useActionState(updateCity, initial);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="min-w-40 flex-1 text-sm text-mute">
        {labels.city}
        <select name="city" defaultValue={city ?? ""} required className="ig-input mt-1.5 block w-full rounded-xl px-3.5 py-2.5 text-base">
          {!city && <option value="">—</option>}
          {cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <SubmitButton className="btn btn-sm !rounded-full">{labels.save}</SubmitButton>
      <div className="w-full">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
