"use client";

import { useActionState } from "react";
import { adminPlaceAction } from "@/app/actions/admin-places";
import { FormMessage, SubmitButton } from "@/components/forms";
import type { ActionState } from "@/lib/validation";

const initial: ActionState = {};

type Base = { section: string; city: string; placeId?: string };

function Hidden({ section, city, placeId }: Base) {
  return (
    <>
      <input type="hidden" name="section" value={section} />
      <input type="hidden" name="city" value={city} />
      {placeId && <input type="hidden" name="placeId" value={placeId} />}
    </>
  );
}

/** One or more buttons that run an admin place action (each button sets `op`). */
export function PlaceButtons({ buttons, ...base }: Base & { buttons: { op: string; label: string; ghost?: boolean }[] }) {
  const [state, action] = useActionState(adminPlaceAction, initial);
  return (
    <form action={action} className="inline-flex flex-wrap items-center gap-2">
      <Hidden {...base} />
      {buttons.map((b) => (
        <SubmitButton key={b.op} name="op" value={b.op} className={b.ghost ? "btn-ghost text-sm" : "btn btn-sm"}>
          {b.label}
        </SubmitButton>
      ))}
      <FormMessage state={state} />
    </form>
  );
}

export function NoteForm({ note, ...base }: Base & { note: string | null }) {
  const [state, action] = useActionState(adminPlaceAction, initial);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <Hidden {...base} />
      <input type="hidden" name="op" value="note" />
      <label className="sr-only" htmlFor={`note-${base.placeId}`}>
        Authority note
      </label>
      <input id={`note-${base.placeId}`} name="note" defaultValue={note ?? ""} maxLength={280} placeholder="Short Authority note (optional)" className="input mt-0 min-w-64 flex-1 py-1 text-base" />
      <SubmitButton className="btn-ghost text-sm">Save note</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

/** Feature or hide any OpenStreetMap place by its link or ID. */
export function AddPlaceForm(base: Base) {
  const [state, action] = useActionState(adminPlaceAction, initial);
  return (
    <form action={action} className="space-y-3">
      <Hidden {...base} />
      <label className="block text-sm">
        OpenStreetMap link or ID
        <input name="placeId" required maxLength={300} placeholder="https://www.openstreetmap.org/node/123…" className="input mt-1 text-base" />
      </label>
      <label className="block text-sm">
        Authority note (for picks, optional)
        <input name="note" maxLength={280} className="input mt-1 text-base" />
      </label>
      <div className="flex gap-2">
        <SubmitButton name="op" value="add-feature" className="btn btn-sm" pending="Looking it up…">
          Add as Authority pick
        </SubmitButton>
        <SubmitButton name="op" value="add-hide" className="btn-ghost text-sm">
          Hide this place
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

/** Add a place OpenStreetMap doesn't have, by its name, category and area. */
export function AddListedForm({ categories, ...base }: Base & { categories: { key: string; label: string }[] }) {
  const [state, action] = useActionState(adminPlaceAction, initial);
  return (
    <form action={action} className="space-y-3">
      <Hidden {...base} />
      <input type="hidden" name="op" value="add-listed" />
      <label className="block text-sm">
        Name
        <input name="name" required minLength={2} maxLength={200} className="input mt-1 text-base" />
      </label>
      <label className="block text-sm">
        Category
        <select name="category" required defaultValue={categories[0]?.key} className="input mt-1 text-base">
          {categories.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Area or address (optional)
        <input name="area" maxLength={300} placeholder="e.g. Durbar Marg" className="input mt-1 text-base" />
      </label>
      <label className="block text-sm">
        Phone (optional)
        <input name="phone" type="tel" maxLength={40} className="input mt-1 text-base" />
      </label>
      <label className="block text-sm">
        Website (optional)
        <input name="website" maxLength={500} placeholder="https://…" className="input mt-1 text-base" />
      </label>
      <label className="block text-sm">
        Authority note (optional)
        <input name="note" maxLength={280} className="input mt-1 text-base" />
      </label>
      <SubmitButton className="btn btn-sm">Add as Authority pick</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
