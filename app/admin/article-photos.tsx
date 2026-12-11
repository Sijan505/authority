"use client";

import { useEffect, useRef, useState } from "react";
import { FieldError, Req } from "@/components/forms";
import {
  ARTICLE_PHOTO_ACCEPT,
  ARTICLE_PHOTO_MAX,
  ARTICLE_PHOTO_TEXT_MAX,
  ARTICLE_PHOTO_UPLOAD_BUDGET,
  ARTICLE_PHOTO_WIDTH,
  articlePhotoUrl,
  checkPhotoFile,
  coverIndex,
  type PhotoMeta,
} from "@/lib/article-photos";

/** A photo already saved with the article. */
export type SavedPhoto = { id: string; caption: string; alt: string; isCover: boolean };

type Item = {
  key: string;
  id?: string; // saved photo
  file?: File; // new photo, or a replacement for a saved one
  preview: string;
  caption: string;
  alt: string;
  cover: boolean;
};

let seq = 0;
const nextKey = () => `p${++seq}`;

/** Whether the browser can open the file as a picture (catches files renamed to .jpg). */
async function canDecode(file: File) {
  try {
    const bmp = await createImageBitmap(file);
    bmp.close();
    return true;
  } catch {
    return false;
  }
}

/** Turns the photo the right way up, makes it at most 1600 px wide and a JPEG no bigger than `maxBytes`. */
async function shrink(file: File, maxBytes: number): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    let width = Math.min(bmp.width, ARTICLE_PHOTO_WIDTH);
    for (let round = 0; round < 4; round++) {
      const c = document.createElement("canvas");
      c.width = width;
      c.height = Math.round((bmp.height * width) / bmp.width);
      const g = c.getContext("2d")!;
      g.fillStyle = "#fcfbf0"; // transparent PNGs get a cream background, not black
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(bmp, 0, 0, c.width, c.height);
      for (const q of [0.85, 0.75, 0.65, 0.55]) {
        const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
        if (blob && blob.size <= maxBytes) {
          bmp.close();
          return blob;
        }
      }
      width = Math.round(width * 0.8);
    }
    bmp.close();
    return null;
  } catch {
    return null;
  }
}

/** The article form's photo list: state, the editor's UI props, and a step that adds the photos to the form data. */
export function useArticlePhotos(saved: SavedPhoto[]) {
  const [items, setItems] = useState<Item[]>(() =>
    saved.map((p) => ({
      key: nextKey(),
      id: p.id,
      preview: articlePhotoUrl(p.id, true),
      caption: p.caption,
      alt: p.alt,
      cover: p.isCover,
    })),
  );
  const [problems, setProblems] = useState<string[]>([]);
  const [missingAlt, setMissingAlt] = useState<Set<string>>(new Set());

  // Free the previews of picked files when the form goes away.
  const live = useRef(items);
  useEffect(() => {
    live.current = items;
  }, [items]);
  useEffect(
    () => () =>
      live.current.forEach((it) => it.file && URL.revokeObjectURL(it.preview)),
    [],
  );

  /** Checks picked files and returns the ones that can be used, with a message for each that can't. */
  async function screen(files: File[]) {
    const ok: File[] = [];
    const bad: string[] = [];
    for (const f of files) {
      const wrong = checkPhotoFile(f) ?? ((await canDecode(f)) ? null : `"${f.name}" could not be opened as a photo.`);
      if (wrong) bad.push(wrong);
      else ok.push(f);
    }
    return { ok, bad };
  }

  async function add(files: File[]) {
    const { ok, bad } = await screen(files);
    const room = ARTICLE_PHOTO_MAX - items.length;
    if (ok.length > room)
      bad.push(
        `An article can have ${ARTICLE_PHOTO_MAX} photos. ${ok.length - Math.max(room, 0)} ${ok.length - room === 1 ? "photo was" : "photos were"} not added.`,
      );
    const added = ok.slice(0, Math.max(room, 0)).map<Item>((file) => ({
      key: nextKey(),
      file,
      preview: URL.createObjectURL(file),
      caption: "",
      alt: "",
      cover: false,
    }));
    setProblems(bad);
    if (added.length) setItems((list) => [...list, ...added]);
  }

  async function replace(key: string, file: File) {
    const { ok, bad } = await screen([file]);
    setProblems(bad);
    if (!ok.length) return;
    setItems((list) =>
      list.map((it) => {
        if (it.key !== key) return it;
        if (it.file) URL.revokeObjectURL(it.preview);
        return { ...it, file: ok[0], preview: URL.createObjectURL(ok[0]) };
      }),
    );
  }

  function remove(key: string) {
    setItems((list) => {
      const gone = list.find((it) => it.key === key);
      if (gone?.file) URL.revokeObjectURL(gone.preview);
      return list.filter((it) => it.key !== key);
    });
  }

  function move(key: string, by: -1 | 1) {
    setItems((list) => {
      const i = list.findIndex((it) => it.key === key);
      const j = i + by;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  function setCover(key: string) {
    setItems((list) => list.map((it) => ({ ...it, cover: it.key === key })));
  }

  function edit(key: string, patch: Partial<Pick<Item, "caption" | "alt">>) {
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));
    if (patch.alt?.trim())
      setMissingAlt((s) => {
        const n = new Set(s);
        n.delete(key);
        return n;
      });
  }

  /** Adds the photo list and the shrunk files to the form data. Returns false (and shows why) if it can't. */
  async function addTo(data: FormData): Promise<boolean> {
    const noAlt = new Set(items.filter((it) => !it.alt.trim()).map((it) => it.key));
    setMissingAlt(noAlt);
    if (noAlt.size) {
      setProblems([`Add alt text to ${noAlt.size === 1 ? "the highlighted photo" : `the ${noAlt.size} highlighted photos`}.`]);
      return false;
    }
    const uploads = items.filter((it) => it.file).length;
    const each = uploads ? ARTICLE_PHOTO_UPLOAD_BUDGET / uploads : 0;
    const meta: PhotoMeta[] = [];
    for (const [i, it] of items.entries()) {
      let upload: string | undefined;
      if (it.file) {
        const blob = await shrink(it.file, each);
        if (!blob) {
          setProblems([`Photo ${i + 1} ("${it.file.name}") could not be prepared. Try a smaller photo.`]);
          return false;
        }
        upload = `photo-${i}`;
        data.append(upload, blob, `${upload}.jpg`);
      }
      meta.push({ id: it.id, upload, caption: it.caption.trim(), alt: it.alt.trim(), cover: it.cover });
    }
    data.set("photos", JSON.stringify(meta));
    setProblems([]);
    return true;
  }

  return { items, problems, missingAlt, add, replace, remove, move, setCover, edit, addTo };
}

type Photos = ReturnType<typeof useArticlePhotos>;

/** The Photos section of the article form. */
export function ArticlePhotosEditor({ photos, error }: { photos: Photos; error?: string }) {
  const { items, problems, missingAlt } = photos;
  const pick = useRef<HTMLInputElement>(null);
  const cover = items.length ? coverIndex(items) : -1;
  const full = items.length >= ARTICLE_PHOTO_MAX;

  return (
    <fieldset aria-describedby="h-photos" className="space-y-4">
      <legend className="label">Photos</legend>
      <p id="h-photos" className="hint">
        JPG, PNG or WebP, up to {ARTICLE_PHOTO_MAX} photos of 5 MB each. The first photo is the cover unless you choose
        another. Photos are saved when you save the article.
      </p>

      {items.length > 0 && (
        <ol className="space-y-4">
          {items.map((it, i) => (
            <li key={it.key} className="card flex flex-col gap-4 p-4 sm:flex-row">
              <div className="shrink-0 sm:w-40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={it.preview}
                  alt={it.alt || `Photo ${i + 1}`}
                  className="aspect-[4/3] w-full rounded border border-line bg-paper object-cover"
                />
                <p className="mt-1 text-sm text-mute">
                  Photo {i + 1}
                  {i === cover && <span className="ml-2 font-semibold text-gold-dark">· Cover</span>}
                  {it.id && it.file && <span className="ml-2">· replaced</span>}
                </p>
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div>
                  <label htmlFor={`alt-${it.key}`} className="label">
                    Alt text <Req />
                  </label>
                  <input
                    id={`alt-${it.key}`}
                    value={it.alt}
                    maxLength={ARTICLE_PHOTO_TEXT_MAX}
                    onChange={(e) => photos.edit(it.key, { alt: e.target.value })}
                    placeholder="What the photo shows"
                    className="input"
                    aria-invalid={missingAlt.has(it.key) || undefined}
                    aria-describedby={missingAlt.has(it.key) ? `e-alt-${it.key}` : undefined}
                  />
                  <FieldError id={`e-alt-${it.key}`} message={missingAlt.has(it.key) ? "Describe the photo for people who can't see it." : undefined} />
                </div>
                <div>
                  <label htmlFor={`cap-${it.key}`} className="label">
                    Caption
                  </label>
                  <input
                    id={`cap-${it.key}`}
                    value={it.caption}
                    maxLength={ARTICLE_PHOTO_TEXT_MAX}
                    onChange={(e) => photos.edit(it.key, { caption: e.target.value })}
                    placeholder="Optional"
                    className="input"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost disabled:cursor-not-allowed disabled:opacity-40" onClick={() => photos.move(it.key, -1)} disabled={i === 0} aria-label={`Move photo ${i + 1} up`}>
                    ↑ Up
                  </button>
                  <button
                    type="button"
                    className="btn-ghost disabled:cursor-not-allowed disabled:opacity-40"
                    onClick={() => photos.move(it.key, 1)}
                    disabled={i === items.length - 1}
                    aria-label={`Move photo ${i + 1} down`}
                  >
                    ↓ Down
                  </button>
                  {i !== cover && (
                    <button type="button" className="btn-ghost" onClick={() => photos.setCover(it.key)}>
                      Set as cover
                    </button>
                  )}
                  <label className="btn-ghost cursor-pointer">
                    Replace
                    <input
                      type="file"
                      accept={ARTICLE_PHOTO_ACCEPT}
                      className="sr-only"
                      aria-label={`Replace photo ${i + 1}`}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) void photos.replace(it.key, f);
                      }}
                    />
                  </label>
                  <button type="button" className="btn-ghost" onClick={() => photos.remove(it.key)} aria-label={`Remove photo ${i + 1}`}>
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div>
        <button type="button" className="btn btn-sm" onClick={() => pick.current?.click()} disabled={full}>
          {items.length ? "Add more photos" : "Add photos"}
        </button>
        {full && <span className="ml-3 text-sm text-mute">That&rsquo;s the most an article can have.</span>}
        <input
          ref={pick}
          type="file"
          multiple
          accept={ARTICLE_PHOTO_ACCEPT}
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) void photos.add(files);
          }}
        />
      </div>

      <div aria-live="polite">
        {[...problems, ...(error ? [error] : [])].map((p) => (
          <p key={p} className="text-error">
            {p}
          </p>
        ))}
      </div>
    </fieldset>
  );
}
