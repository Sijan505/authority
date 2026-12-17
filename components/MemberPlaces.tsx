"use client";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  addPlacePhotos,
  removeMemberPlace,
  removePlacePhoto,
} from "@/app/actions/member-places";
import { copy } from "@/content/copy";
import {
  PLACE_PHOTOS_PER_UPLOAD,
  PLACE_PHOTO_EDGE,
  PLACE_PHOTO_MAX_BYTES,
} from "@/lib/photo";
import type { ActionState } from "@/lib/validation";

const t = copy.places.member;
const initial: ActionState = {};
const BUDGET = 3.8 * 1024 * 1024; // one upload, under the 4 MB server-action limit

type Shot = { blob: Blob; url: string };

/** Turns a picked photo the right way up, scales its long side to PLACE_PHOTO_EDGE and makes a JPEG. */
async function shrink(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    const k = Math.min(
      1,
      PLACE_PHOTO_EDGE / Math.max(bitmap.width, bitmap.height),
    );
    const c = document.createElement("canvas");
    c.width = Math.round(bitmap.width * k);
    c.height = Math.round(bitmap.height * k);
    c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
    bitmap.close();
    for (const q of [0.82, 0.72, 0.6]) {
      const blob = await new Promise<Blob | null>((r) =>
        c.toBlob(r, "image/jpeg", q),
      );
      if (blob && blob.size <= PLACE_PHOTO_MAX_BYTES) return blob;
    }
    return null;
  } catch {
    return null;
  }
}

/** Picks up to five photos, shrinks them on the phone and shows them as a row of thumbnails. */
function usePhotos() {
  const [shots, setShots] = useState<Shot[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Frees the previews when the form goes away.
  const latest = useRef(shots);
  useEffect(() => {
    latest.current = shots;
  }, [shots]);
  useEffect(() => () => latest.current.forEach((s) => URL.revokeObjectURL(s.url)), []);

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setError("");
    const room = PLACE_PHOTOS_PER_UPLOAD - shots.length;
    if (files.length > room) setError(t.tooManyPhotos(PLACE_PHOTOS_PER_UPLOAD));
    setBusy(true);
    const made: Shot[] = [];
    for (const f of Array.from(files).slice(0, Math.max(0, room))) {
      const blob = await shrink(f);
      if (!blob) {
        setError(t.photoType);
        continue;
      }
      made.push({ blob, url: URL.createObjectURL(blob) });
    }
    setBusy(false);
    const next = [...shots, ...made];
    if (next.reduce((n, s) => n + s.blob.size, 0) > BUDGET) {
      made.forEach((s) => URL.revokeObjectURL(s.url));
      setError(t.photoTooBig);
      return;
    }
    setShots(next);
  };
  const remove = (i: number) =>
    setShots((list) => {
      URL.revokeObjectURL(list[i].url);
      return list.filter((_, j) => j !== i);
    });
  const clear = () =>
    setShots((list) => {
      list.forEach((s) => URL.revokeObjectURL(s.url));
      return [];
    });
  const appendTo = (fd: FormData) =>
    shots.forEach((s, i) => fd.append("photos", s.blob, `photo-${i + 1}.jpg`));
  return { shots, busy, error, add, remove, clear, appendTo };
}

const CameraIcon = ({ className = "h-6 w-6" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);

/** The photo row: thumbnails with a remove button, and a tile to add more. */
function PhotoRow({
  photos,
  label,
  hint,
  error,
}: {
  photos: ReturnType<typeof usePhotos>;
  label: string;
  hint?: string;
  error?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const f = t.form;
  const full = photos.shots.length >= PLACE_PHOTOS_PER_UPLOAD;
  return (
    <fieldset>
      <legend className="text-[0.875rem] font-medium">{label}</legend>
      {hint && <p className="mt-0.5 text-[0.8125rem] text-mute">{hint}</p>}
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => (photos.add(e.target.files), (e.target.value = ""))}
      />
      {photos.shots.length === 0 ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={photos.busy}
          className="mp-drop mt-3 flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-2xl text-tika transition-colors"
        >
          <CameraIcon className="h-8 w-8" />
          <span className="font-serif text-[1.125rem] text-ink">
            {photos.busy ? f.preparing : f.addPhotos}
          </span>
        </button>
      ) : (
        <div className="swipe-rail -mx-5 mt-3 flex gap-2.5 overflow-x-auto px-5 pb-1">
          {photos.shots.map((s, i) => (
            <div
              key={s.url}
              className="relative h-32 w-28 shrink-0 overflow-hidden rounded-xl border border-line bg-gold-pale"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.url} alt="" className="h-full w-full object-cover" />
              {i === 0 && (
                <span className="absolute bottom-1.5 left-1.5 rounded-full bg-ink/75 px-2 py-0.5 text-[0.625rem] font-medium tracking-wide text-ivory uppercase">
                  {f.cover}
                </span>
              )}
              <button
                type="button"
                onClick={() => photos.remove(i)}
                aria-label={f.removePhoto}
                className="absolute top-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-full bg-ink/70 text-ivory backdrop-blur hover:bg-ink"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          ))}
          {!full && (
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={photos.busy}
              className="mp-drop flex h-32 w-28 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl text-[0.75rem] text-tika"
            >
              <CameraIcon />
              {photos.busy ? f.preparing : f.addMore}
            </button>
          )}
        </div>
      )}
      {(photos.error || error) && (
        <p className="mt-2 text-[0.875rem] text-error">
          {photos.error || error}
        </p>
      )}
    </fieldset>
  );
}



/** "Add photos" on a place's page, for any member. */
export function AddPlacePhotos({ placeId }: { placeId: string }) {
  const [state, action] = useActionState(addPlacePhotos, initial);
  const [pending, start] = useTransition();
  const photos = usePhotos();
  const { clear } = photos;
  useEffect(() => {
    if (state.ok) clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData();
        fd.set("placeId", placeId);
        photos.appendTo(fd);
        start(() => action(fd));
      }}
      className="ed-card p-4"
    >
      <PhotoRow photos={photos} label={t.addPhotos} />
      {photos.shots.length > 0 && (
        <button
          type="submit"
          disabled={pending || photos.busy}
          className="btn btn-sm mt-3 w-full !rounded-full"
        >
          {pending ? t.uploading : t.addPhotos}
        </button>
      )}
      <div aria-live="polite">
        {state.message && (
          <p
            className={`mt-2 text-[0.875rem] ${state.ok ? "text-tika" : "text-error"}`}
          >
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

/** A remove button that asks for a second tap, instead of a browser dialog. */
function TwoTap({
  label,
  confirm,
  className,
  onConfirm,
  pending,
}: {
  label: string;
  confirm: string;
  className: string;
  onConfirm: () => void;
  pending: boolean;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(id);
  }, [armed]);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      className={`${className} ${armed ? "!bg-error !text-white" : ""}`}
    >
      {armed ? confirm : label}
    </button>
  );
}

export function RemovePlacePhoto({ photoId }: { photoId: string }) {
  const [, action] = useActionState(removePlacePhoto, initial);
  const [pending, start] = useTransition();
  return (
    <TwoTap
      label={t.removePhoto}
      confirm={t.removePhotoConfirm}
      pending={pending}
      className="rounded-full bg-ink/70 px-2.5 py-1 text-[0.6875rem] font-medium text-ivory backdrop-blur"
      onConfirm={() => {
        const fd = new FormData();
        fd.set("photoId", photoId);
        start(() => action(fd));
      }}
    />
  );
}

export function RemoveMemberPlace({ placeId }: { placeId: string }) {
  const [state, action] = useActionState(removeMemberPlace, initial);
  const [pending, start] = useTransition();
  return (
    <div className="text-center">
      <TwoTap
        label={t.remove}
        confirm={t.removeConfirm}
        pending={pending}
        className="rounded-full border border-line px-4 py-2 text-[0.8125rem] text-mute transition-colors hover:text-error"
        onConfirm={() => {
          const fd = new FormData();
          fd.set("placeId", placeId);
          start(() => action(fd));
        }}
      />
      {state.message && !state.ok && (
        <p className="mt-2 text-[0.875rem] text-error">{state.message}</p>
      )}
    </div>
  );
}

/** The photo strip at the top of a place: swipe through, with "2 of 5". */
export function PlaceGallery({
  photos,
  name,
}: {
  photos: { id: string; url: string }[];
  name: string;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gold-pale">
      <div
        ref={rail}
        onScroll={(e) =>
          setI(
            Math.round(
              e.currentTarget.scrollLeft / e.currentTarget.clientWidth,
            ),
          )
        }
        className="swipe-rail flex aspect-[4/5] snap-x snap-mandatory overflow-x-auto sm:aspect-[16/11]"
      >
        {photos.map((p, k) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={p.id}
            src={p.url}
            alt={k === 0 ? name : ""}
            loading={k === 0 ? "eager" : "lazy"}
            className="h-full w-full shrink-0 snap-center object-cover"
          />
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/45 to-transparent" />
      {photos.length > 1 && (
        <>
          <span className="absolute top-3 right-3 rounded-full bg-black/45 px-2.5 py-1 text-[0.75rem] font-medium text-white tabular-nums backdrop-blur">
            {t.photosOf(i + 1, photos.length)}
          </span>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {photos.map((p, k) => (
              <span
                key={p.id}
                className={`h-1.5 rounded-full transition-all ${k === i ? "w-5 bg-white" : "w-1.5 bg-white/55"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
