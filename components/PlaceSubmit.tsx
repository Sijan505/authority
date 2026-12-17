"use client";

import { upload } from "@vercel/blob/client";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { type PlaceFormState, submitPlace } from "@/app/actions/places";
import { placeText } from "@/content/place-submissions";

const t = placeText.form;
const e = placeText.errors;
const L = placeText.limits;

type Shot = { id: number; blob: Blob; url: string; path?: string };

const ACCEPT = "image/jpeg,image/png,image/heic,image/heif,.heic,.heif,.jpg,.jpeg,.png";
const okType = (f: File) => /^image\/(jpeg|png|heic|heif)$/.test(f.type) || /\.(jpe?g|png|heic|heif)$/i.test(f.name);

/**
 * Turns a picked photo upright, scales its long side to 1600 px and makes a JPEG. Drawing it on a
 * canvas keeps only the pixels, so EXIF (and its GPS location) never leaves the phone. iPhones
 * read HEIC here; a browser that can't read the file returns null.
 */
async function prepare(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, L.photoEdge / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bitmap.width * k);
    c.height = Math.round(bitmap.height * k);
    c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
    bitmap.close();
    return await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
  } catch {
    return null;
  }
}

let nextId = 1;

/** "Add a place": name, category, area, photos, highlights, why, phone and hours. */
export function PlaceSubmitForm({ section, userId, categories }: { section: string; userId: string; categories: { key: string; label: string }[] }) {
  const [state, action, pending] = useActionState<PlaceFormState, FormData>(submitPlace, {});
  const [shots, setShots] = useState<Shot[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [why, setWhy] = useState("");
  const [dismissed, setDismissed] = useState<PlaceFormState | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  // Frees the previews when the form goes away.
  const latest = useRef(shots);
  useEffect(() => {
    latest.current = shots;
  }, [shots]);
  useEffect(() => () => latest.current.forEach((s) => URL.revokeObjectURL(s.url)), []);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setPhotoError("");
    const room = L.photosMax - shots.length;
    const list = Array.from(files);
    if (list.length > room) setPhotoError(e.photosCount);
    setBusy(t.preparing);
    const made: Shot[] = [];
    for (const f of list.slice(0, Math.max(0, room))) {
      if (f.size > L.photoMaxBytes) {
        setPhotoError(e.photoBig);
        continue;
      }
      const blob = okType(f) ? await prepare(f) : null;
      if (!blob) {
        setPhotoError(e.photoType);
        continue;
      }
      made.push({ id: nextId++, blob, url: URL.createObjectURL(blob) });
    }
    setBusy(null);
    setShots((s) => [...s, ...made]);
    if (picker.current) picker.current.value = "";
  };

  const remove = (id: number) =>
    setShots((list) => {
      const s = list.find((x) => x.id === id);
      if (s) URL.revokeObjectURL(s.url);
      return list.filter((x) => x.id !== id);
    });

  /** Uploads any photos not yet uploaded, then sends the form (with confirm=1 after a duplicate warning). */
  const send = async (confirm = false) => {
    if (!form.current) return;
    setPhotoError("");
    if (shots.length < L.photosMin) {
      setPhotoError(e.photosCount);
      return;
    }
    const uploaded: Shot[] = [];
    try {
      for (const [i, s] of shots.entries()) {
        setBusy(t.uploading(i + 1, shots.length));
        if (s.path) {
          uploaded.push(s);
          continue;
        }
        const r = await upload(`place-uploads/${userId}/photo.jpg`, s.blob, { access: "private", handleUploadUrl: "/api/places/upload", contentType: "image/jpeg" });
        uploaded.push({ ...s, path: r.pathname });
      }
    } catch {
      setBusy(null);
      setShots((list) => list.map((s) => uploaded.find((u) => u.id === s.id) ?? s));
      setPhotoError(e.photoUpload);
      return;
    }
    setBusy(null);
    setShots(uploaded);
    const fd = new FormData(form.current);
    for (const s of uploaded) fd.append("upload", s.path!);
    if (confirm) fd.set("confirmDifferent", "1");
    setDismissed(null);
    startTransition(() => action(fd));
  };

  const err = (k: string) => state.errors?.[k];
  const dupes = state.duplicates?.length && dismissed !== state ? state.duplicates : null;
  const working = !!busy || pending;

  return (
    <form
      ref={form}
      onSubmit={(ev) => {
        ev.preventDefault();
        void send();
      }}
      className="space-y-6"
      noValidate
    >
      <input type="hidden" name="section" value={section} />

      <Field label={t.name} error={err("name")}>
        <input name="name" required minLength={L.nameMin} maxLength={L.nameMax} placeholder={t.namePlaceholder} className="input w-full" autoComplete="off" />
      </Field>

      <fieldset>
        <legend className="mb-2 font-medium">{t.category}</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((c, i) => (
            <label key={c.key} className="cursor-pointer">
              <input type="radio" name="category" value={c.key} defaultChecked={i === 0} className="peer sr-only" />
              <span className="inline-block rounded-full border border-line px-4 py-2 text-[0.875rem] peer-checked:border-[#2e1209] peer-checked:bg-[#2e1209] peer-checked:text-[#fcfbf0] peer-focus-visible:ring-2 peer-focus-visible:ring-[#b07a14]">
                {c.label}
              </span>
            </label>
          ))}
        </div>
        {err("category") && <p className="mt-1 text-[0.8125rem] text-error">{err("category")}</p>}
      </fieldset>

      <Field label={t.area} error={err("area")}>
        <input name="area" required maxLength={L.areaMax} placeholder={t.areaPlaceholder} className="input w-full" />
      </Field>

      <div>
        <p className="font-medium">{t.photos}</p>
        <p className="mt-0.5 text-[0.8125rem] text-mute">{t.photosHint}</p>
        <ul className="mt-3 grid grid-cols-3 gap-2">
          {shots.map((s, i) => (
            <li key={s.id} className="relative aspect-square overflow-hidden rounded-xl bg-gold-pale">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.url} alt="" className="h-full w-full object-cover" />
              {i === 0 && <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[0.6875rem] text-white">{t.cover}</span>}
              <button type="button" onClick={() => remove(s.id)} disabled={working} aria-label={t.removePhoto} className="absolute top-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white">
                ×
              </button>
            </li>
          ))}
          {shots.length < L.photosMax && (
            <li>
              <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border border-dashed border-[#b07a14]/60 text-center text-[0.8125rem] text-[#b07a14]">
                <span>
                  <span className="block text-2xl leading-none">+</span>
                  {shots.length ? t.addMore : t.addPhotos}
                </span>
                <input ref={picker} type="file" accept={ACCEPT} multiple className="sr-only" onChange={(ev) => void add(ev.target.files)} disabled={working} />
              </label>
            </li>
          )}
        </ul>
        {(photoError || err("photos")) && <p className="mt-2 text-[0.8125rem] text-error">{photoError || err("photos")}</p>}
      </div>

      <fieldset>
        <legend className="font-medium">{t.highlights}</legend>
        <p className="mt-0.5 text-[0.8125rem] text-mute">{t.highlightsHint}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {t.highlightPlaceholder.map((p, i) => (
            <input key={i} name="highlight" maxLength={L.highlightMax} placeholder={p} aria-label={`${t.highlights} ${i + 1}`} className="input w-full" />
          ))}
        </div>
        {err("highlights") && <p className="mt-1 text-[0.8125rem] text-error">{err("highlights")}</p>}
      </fieldset>

      <Field label={t.why} error={err("why")} hint={`${t.whyHint} ${why.trim().length}/${L.whyMax}`}>
        <textarea name="why" required rows={4} minLength={L.whyMin} maxLength={L.whyMax} value={why} onChange={(ev) => setWhy(ev.target.value)} className="input w-full" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.phone} error={err("phone")}>
          <input name="phone" type="tel" maxLength={L.phoneMax} className="input w-full" autoComplete="off" />
        </Field>
        <Field label={t.hours} error={err("hours")}>
          <input name="hours" maxLength={L.hoursMax} placeholder={t.hoursPlaceholder} className="input w-full" />
        </Field>
      </div>

      {dupes && (
        <div role="alertdialog" aria-labelledby="dupe-h" className="rounded-2xl border border-[#b07a14]/50 bg-[#b07a14]/[0.07] p-4">
          <h2 id="dupe-h" className="font-serif text-[1.25rem]">
            {t.duplicateHeading}
          </h2>
          <p className="mt-1 text-[0.875rem] text-mute">{t.duplicateBody}</p>
          <ul className="mt-2 space-y-1 text-[0.9375rem]">
            {dupes.map((d, i) => (
              <li key={i}>
                {d.href ? (
                  <Link href={d.href} className="font-medium underline">
                    {d.name}
                  </Link>
                ) : (
                  <span className="font-medium">{d.name}</span>
                )}{" "}
                <span className="text-mute">
                  · {d.area} · {d.status}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => void send(true)} disabled={working} className="btn btn-sm !rounded-full">
              {t.duplicateConfirm}
            </button>
            <button type="button" onClick={() => setDismissed(state)} className="btn btn-sm btn-alt !rounded-full">
              {t.duplicateCancel}
            </button>
          </div>
        </div>
      )}

      {!dupes && state.message && !state.ok && (
        <p role="alert" className="text-error">
          {state.message}
        </p>
      )}

      <button type="submit" disabled={working} className="btn w-full !rounded-full">
        {busy ?? (pending ? t.submitting : t.submit)}
      </button>
    </form>
  );
}

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="font-medium">{label}</span>
      {hint && <span className="mt-0.5 block text-[0.8125rem] text-mute">{hint}</span>}
      <span className="mt-2 block">{children}</span>
      {error && <span className="mt-1 block text-[0.8125rem] text-error">{error}</span>}
    </label>
  );
}
