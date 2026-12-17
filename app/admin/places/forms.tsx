"use client";

import { useActionState, useState } from "react";
import { approvePlace, editPlace, rejectPlace, removePlace } from "@/app/actions/places";
import { FormMessage, PendingButton } from "@/components/forms";
import { placeText } from "@/content/place-submissions";
import type { ActionState } from "@/lib/validation";

const t = placeText.admin;
const f = placeText.form;
const L = placeText.limits;

export type AdminPlace = {
  id: string;
  name: string;
  category: string | null;
  area: string;
  highlights: string[];
  why: string;
  phone: string | null;
  hours: string | null;
};

/** Approve, reject with a reason, edit, or remove one place. Results show as the admin popup. */
export function PlaceReview({ place, status, categories }: { place: AdminPlace; status: string; categories: { key: string; label: string }[] }) {
  const [approveState, approve, approving] = useActionState(approvePlace, {} as ActionState);
  const [rejectState, reject, rejecting] = useActionState(rejectPlace, {} as ActionState);
  const [removeState, remove, removing] = useActionState(removePlace, {} as ActionState);
  const [mode, setMode] = useState<"none" | "reject" | "edit">("none");
  const [armed, setArmed] = useState(false);

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        {status !== "published" && (
          <form action={approve}>
            <input type="hidden" name="id" value={place.id} />
            <PendingButton pending={approving} pendingLabel={t.approving} className="btn btn-sm">
              {t.approve}
            </PendingButton>
          </form>
        )}
        {status !== "rejected" && (
          <button type="button" onClick={() => setMode(mode === "reject" ? "none" : "reject")} className="btn btn-sm btn-alt" aria-expanded={mode === "reject"}>
            {t.reject}
          </button>
        )}
        <button type="button" onClick={() => setMode(mode === "edit" ? "none" : "edit")} className="btn btn-sm btn-alt" aria-expanded={mode === "edit"}>
          {t.edit}
        </button>
        <form
          action={remove}
          onSubmit={(e) => {
            if (!armed) {
              e.preventDefault();
              setArmed(true);
            }
          }}
        >
          <input type="hidden" name="id" value={place.id} />
          <PendingButton pending={removing} pendingLabel="…" className="btn btn-sm btn-alt !text-error">
            {armed ? t.removeConfirm : t.remove}
          </PendingButton>
        </form>
      </div>
      <FormMessage state={approveState} />
      <FormMessage state={removeState} />

      {mode === "reject" && (
        <form action={reject} className="space-y-2">
          <input type="hidden" name="id" value={place.id} />
          <label className="block">
            <span className="text-sm text-mute">{t.reasonLabel}</span>
            <textarea name="reason" required minLength={3} maxLength={300} rows={2} placeholder={t.reasonPlaceholder} className="input mt-1 w-full" />
          </label>
          <PendingButton pending={rejecting} pendingLabel={t.rejecting} className="btn btn-sm">
            {t.reject}
          </PendingButton>
          <FormMessage state={rejectState} />
        </form>
      )}

      {mode === "edit" && <EditPlace place={place} categories={categories} />}
    </div>
  );
}

function EditPlace({ place, categories }: { place: AdminPlace; categories: { key: string; label: string }[] }) {
  const [state, action, pending] = useActionState(editPlace, {} as ActionState);
  const hl = [...place.highlights, "", "", ""].slice(0, L.highlightsMax);
  return (
    <form action={action} className="grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-2">
      <input type="hidden" name="id" value={place.id} />
      <label className="block">
        <span className="text-sm text-mute">{f.name}</span>
        <input name="name" defaultValue={place.name} required maxLength={L.nameMax} className="input mt-1 w-full" />
      </label>
      <label className="block">
        <span className="text-sm text-mute">{f.category}</span>
        <select name="category" defaultValue={place.category ?? ""} className="input mt-1 w-full">
          {categories.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="text-sm text-mute">{f.area}</span>
        <input name="area" defaultValue={place.area} required maxLength={L.areaMax} className="input mt-1 w-full" />
      </label>
      <fieldset>
        <legend className="text-sm text-mute">{f.highlights}</legend>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {hl.map((h, i) => (
            <input key={i} name="highlight" defaultValue={h} maxLength={L.highlightMax} aria-label={`${f.highlights} ${i + 1}`} className="input w-full" />
          ))}
        </div>
      </fieldset>
      <label className="block sm:col-span-2">
        <span className="text-sm text-mute">{f.why}</span>
        <textarea name="why" defaultValue={place.why} required minLength={L.whyMin} maxLength={L.whyMax} rows={3} className="input mt-1 w-full" />
      </label>
      <label className="block">
        <span className="text-sm text-mute">{f.phone}</span>
        <input name="phone" defaultValue={place.phone ?? ""} maxLength={L.phoneMax} className="input mt-1 w-full" />
      </label>
      <label className="block">
        <span className="text-sm text-mute">{f.hours}</span>
        <input name="hours" defaultValue={place.hours ?? ""} maxLength={L.hoursMax} className="input mt-1 w-full" />
      </label>
      <div className="sm:col-span-2">
        <PendingButton pending={pending} pendingLabel={t.saving} className="btn btn-sm">
          {t.save}
        </PendingButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
