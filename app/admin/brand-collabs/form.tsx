"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteBrandCollab, saveBrandCollab } from "@/app/actions/brand-collabs";
import { FieldError, FormMessage, PendingButton } from "@/components/forms";
import { COLLAB_CATEGORIES, COLLAB_PHOTO_EDGE, COLLAB_PHOTO_MAX_BYTES, COLLAB_SECTIONS, collabCategoryKeys, collabSectionKeys, type CollabAudience, type CollabCategory, type CollabSection, COLLAB_AUDIENCES } from "@/lib/brand-collabs";
import type { ActionState } from "@/lib/validation";
import { ConfirmDeleteButton, Text } from "../forms";

export type CollabValues = {
  id?: string;
  brand: string;
  title: string;
  details: string;
  category: CollabCategory;
  section: CollabSection;
  subtitle: string;
  offer: string;
  offerNote: string;
  facts: string;
  audience: CollabAudience;
  viewers: string[];
  city: string;
  deadline: string;
  status: "draft" | "open" | "closed";
  photo: string | null;
};

/** The right way up, at most 1600 px on the long side, a JPEG small enough to send. */
async function shrink(file: File): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    let edge = Math.min(Math.max(bmp.width, bmp.height), COLLAB_PHOTO_EDGE);
    for (let round = 0; round < 3; round++) {
      const k = edge / Math.max(bmp.width, bmp.height);
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(bmp.width * k));
      c.height = Math.max(1, Math.round(bmp.height * k));
      const g = c.getContext("2d")!;
      g.fillStyle = "#fcfbf0";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(bmp, 0, 0, c.width, c.height);
      for (const q of [0.85, 0.75, 0.65]) {
        const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
        if (blob && blob.size <= COLLAB_PHOTO_MAX_BYTES) {
          bmp.close();
          return blob;
        }
      }
      edge = Math.round(edge * 0.8);
    }
    bmp.close();
    return null;
  } catch {
    return null;
  }
}

/** Create or edit a brand collab: brand, what it is, the option it sits under, photo. */
export type ListMember = { id: string; name: string; note: string };

/** Who sees the collab: every member, or only the members ticked here (to check it before it's public). */
function AudiencePicker({ values, members }: { values: CollabValues; members: ListMember[] }) {
  const [audience, setAudience] = useState<CollabAudience>(values.audience);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(values.viewers));
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  return (
    <fieldset>
      <legend className="label">Show to</legend>
      <div className="mt-2 inline-flex flex-wrap rounded-[10px] bg-ivory p-[3px] shadow-[inset_0_0_0_1px_var(--color-line)]">
        {(Object.keys(COLLAB_AUDIENCES) as CollabAudience[]).map((v) => (
          <label
            key={v}
            className="cursor-pointer rounded-lg px-4 py-1.5 text-[0.8125rem] font-semibold text-mute has-[:checked]:bg-paper has-[:checked]:text-ink has-[:checked]:shadow-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tika"
          >
            <input type="radio" name="audience" value={v} checked={audience === v} onChange={() => setAudience(v)} className="sr-only" />
            {COLLAB_AUDIENCES[v]}
          </label>
        ))}
      </div>
      <div className={audience === "listed" ? "mt-3" : "hidden"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="search"
            value={q}
            onChange={(ev) => setQ(ev.target.value)}
            placeholder="Search members"
            aria-label="Search members"
            className="input max-w-xs"
          />
          <span className="text-[0.8125rem] text-mute tabular-nums">
            {picked.size} listed · admins always see it
          </span>
        </div>
        <ul className="mt-2 max-h-64 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-paper">
          {members.map((m) => (
            <li key={m.id} className={needle && !`${m.name} ${m.note}`.toLowerCase().includes(needle) ? "hidden" : ""}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-gold-pale/30">
                <input
                  type="checkbox"
                  name="viewers"
                  value={m.id}
                  checked={picked.has(m.id)}
                  onChange={(ev) =>
                    setPicked((prev) => {
                      const next = new Set(prev);
                      if (ev.target.checked) next.add(m.id);
                      else next.delete(m.id);
                      return next;
                    })
                  }
                  className="h-4 w-4"
                />
                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                <span className="shrink-0 text-xs text-mute">{m.note}</span>
              </label>
            </li>
          ))}
          {members.length === 0 && <li className="px-3 py-4 text-center text-sm text-mute">No active members.</li>}
        </ul>
      </div>
    </fieldset>
  );
}

export function CollabForm({ values, cities, members }: { values: CollabValues; cities: string[]; members: ListMember[] }) {
  const [state, action, pending] = useActionState(saveBrandCollab, {} as ActionState);
  const [, startTransition] = useTransition();
  const [preview, setPreview] = useState<string | null>(values.photo);
  const [photoError, setPhotoError] = useState<string>();
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const e = state.errors ?? {};
  const isNew = !values.id;

  useEffect(() => () => void (preview?.startsWith("blob:") && URL.revokeObjectURL(preview)), [preview]);

  const onSubmit = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const form = ev.currentTarget;
    const data = new FormData(form);
    const picked = data.get("photo");
    data.delete("photo");
    if (picked instanceof File && picked.size > 0) {
      setBusy(true);
      const small = await shrink(picked);
      setBusy(false);
      if (!small) {
        setPhotoError("That photo could not be read. Try a JPEG or PNG.");
        return;
      }
      data.set("photo", new File([small], "photo.jpg", { type: "image/jpeg" }));
    }
    setPhotoError(undefined);
    startTransition(() => action(data));
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      {values.status === "draft" || isNew ? (
        <fieldset>
          <legend className="label">Status</legend>
          <div className="mt-2 inline-flex rounded-[10px] bg-ivory p-[3px] shadow-[inset_0_0_0_1px_var(--color-line)]">
            {(
              [
                ["open", "Live"],
                ["draft", "Draft"],
              ] as const
            ).map(([v, label]) => (
              <label
                key={v}
                className="cursor-pointer rounded-lg px-4 py-1.5 text-[0.8125rem] font-semibold text-mute has-[:checked]:bg-paper has-[:checked]:text-ink has-[:checked]:shadow-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tika"
              >
                <input type="radio" name="status" value={v} defaultChecked={(isNew ? "open" : values.status) === v} className="sr-only" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <input type="hidden" name="status" value={values.status} />
      )}

      <fieldset>
        <legend className="label">Section</legend>
        <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-2xl bg-paper p-[5px] shadow-[inset_0_0_0_1px_var(--color-line)]">
          {collabSectionKeys.map((k) => (
            <label
              key={k}
              className={`cursor-pointer rounded-xl px-1 py-2.5 text-center text-[0.84375rem] font-bold text-mute has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tika ${
                { gaas: "has-[:checked]:bg-[#9a4a1f]", baas: "has-[:checked]:bg-[#2f5566]", kapas: "has-[:checked]:bg-[#5d5a4f]" }[k]
              } has-[:checked]:text-white`}
            >
              <input type="radio" name="section" value={k} defaultChecked={values.section === k} className="sr-only" />
              {COLLAB_SECTIONS[k].name}
              <small className="block text-[0.65625rem] font-medium opacity-80">{COLLAB_SECTIONS[k].sub}</small>
            </label>
          ))}
        </div>
        <FieldError id="e-section" message={e.section} />
      </fieldset>

      <fieldset>
        <legend className="label">Type</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {collabCategoryKeys.map((k) => (
            <label key={k} className="flex min-h-11 cursor-pointer items-center rounded-lg border border-line px-3 text-sm has-[:checked]:border-ink has-[:checked]:bg-gold-pale/60 has-[:checked]:font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tika">
              <input type="radio" name="category" value={k} defaultChecked={values.category === k} className="sr-only" />
              {COLLAB_CATEGORIES[k].label}
            </label>
          ))}
        </div>
        <FieldError id="e-category" message={e.category} />
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <Text name="brand" label="Brand" defaultValue={values.brand} error={e.brand} />
        <div>
          <label htmlFor="f-city" className="label">
            City (optional)
          </label>
          <input id="f-city" name="city" list="collab-cities" defaultValue={values.city} className="input" maxLength={60} />
          <datalist id="collab-cities">
            {cities.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <FieldError id="e-city" message={e.city} />
        </div>
      </div>
      <Text name="subtitle" label="Subtitle (optional)" defaultValue={values.subtitle} error={e.subtitle} hint="e.g. 3 outlets · Bharatpur, Narayangadh" />
      <div className="grid gap-6 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <Text name="offer" label="Offer (optional)" defaultValue={values.offer} error={e.offer} hint="e.g. 15% off" />
        <Text name="offerNote" label="Offer note (optional)" defaultValue={values.offerNote} error={e.offerNote} hint="e.g. Whole bill, dine-in" />
      </div>
      <Text name="facts" label="Facts (optional)" rows={4} defaultValue={values.facts} error={e.facts} hint="One per line, e.g. Minimum spend: NPR 1,000" />
      <Text name="title" label="Title" defaultValue={values.title} error={e.title} hint="e.g. Stylist for a winter lookbook" />
      <Text name="details" label="Details" rows={6} defaultValue={values.details} error={e.details} hint="What the brand needs, dates, what members get." />

      <div className="max-w-xs">
        <Text name="deadline" type="date" label="Apply by (optional)" defaultValue={values.deadline} error={e.deadline} />
      </div>

      <div>
        <span className="label">Photo (optional)</span>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          {preview && !removed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-24 w-32 rounded-lg object-cover shadow-[0_0_0_1px_var(--color-line)]" />
          ) : (
            <span className="grid h-24 w-32 place-items-center rounded-lg bg-gold-pale/40 text-xs text-mute">No photo</span>
          )}
          <div className="space-y-2">
            <input
              type="file"
              name="photo"
              accept="image/*"
              className="block text-sm"
              aria-describedby={photoError || e.photo ? "e-photo" : undefined}
              onChange={(ev) => {
                const f = ev.target.files?.[0];
                setRemoved(false);
                setPreview(f ? URL.createObjectURL(f) : values.photo);
              }}
            />
            {values.photo && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="removePhoto" checked={removed} onChange={(ev) => setRemoved(ev.target.checked)} className="h-4 w-4" />
                Remove photo
              </label>
            )}
          </div>
        </div>
        <FieldError id="e-photo" message={photoError ?? e.photo} />
      </div>

      <AudiencePicker values={values} members={members} />

      <label className="flex items-center gap-2">
        <input type="checkbox" name="notify" defaultChecked={isNew} className="h-4 w-4" />
        Notify members who can see it, once it&apos;s live
      </label>

      <FormMessage state={state} />
      <PendingButton pending={pending || busy} pendingLabel={busy ? "Preparing photo…" : "Saving…"}>
        {isNew ? "Post collab" : "Save collab"}
      </PendingButton>
    </form>
  );
}

export function DeleteCollabButton({ id, title, className }: { id: string; title: string; className?: string }) {
  return (
    <ConfirmDeleteButton
      id={id}
      title={title}
      className={className}
      action={deleteBrandCollab}
      message={`Delete "${title}"? Everyone who said they're interested is removed too. This can't be undone.`}
    />
  );
}
