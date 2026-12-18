"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addComment, addPost, reportContent, toggleBlock } from "@/app/actions/community";
import { FieldError, FormMessage, SubmitButton } from "@/components/forms";
import { copy } from "@/content/copy";
import { COMMENT_PHOTO_EDGE, COMMENT_PHOTO_MAX_BYTES } from "@/lib/comment-photos";
import type { ActionState } from "@/lib/validation";

const initial: ActionState = {};

/** Resets the form after a successful submit. */
function useResetOnSuccess(state: ActionState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

/**
 * Scales a picked or camera photo down to COMMENT_PHOTO_EDGE px on its long side, the right way up,
 * as a JPEG under COMMENT_PHOTO_MAX_BYTES, so even a 48-megapixel photo uploads quickly. An <img>
 * decodes it first (phones handle big photos and iPhone HEIC that way); createImageBitmap is the fallback.
 */
async function shrinkCommentPhoto(file: File): Promise<Blob | null> {
  const draw = (src: CanvasImageSource, w: number, h: number) => {
    if (!w || !h) throw new Error("empty image");
    const k = Math.min(1, COMMENT_PHOTO_EDGE / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, 0, 0, c.width, c.height);
    return c;
  };
  let canvas: HTMLCanvasElement;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    canvas = draw(img, img.naturalWidth, img.naturalHeight);
  } catch {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      canvas = draw(bitmap, bitmap.width, bitmap.height);
      bitmap.close();
    } catch {
      return null;
    }
  } finally {
    URL.revokeObjectURL(url);
  }
  for (const q of [0.82, 0.72, 0.6]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= COMMENT_PHOTO_MAX_BYTES) return blob;
  }
  return null;
}

/** Hidden file input behind a button; `camera` opens the phone's camera directly, `compact` shows just the icon. */
function PhotoButton({ label, camera, compact, disabled, onPick }: { label: string; camera?: boolean; compact?: boolean; disabled: boolean; onPick: (f: File) => void }) {
  return (
    <label
      title={compact ? label : undefined}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-tika ${
        compact ? "h-10 w-10 text-mute hover:bg-gold-pale hover:text-ink" : "min-h-10 border border-line px-3.5 text-sm hover:bg-gold-pale"
      } ${disabled ? "pointer-events-none opacity-50" : ""}`}
    >
      <input
        type="file"
        accept="image/*"
        capture={camera ? "environment" : undefined}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onPick(f);
        }}
      />
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {camera ? (
          <path d="M4 8h3l1.5-2h7L17 8h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" />
        ) : (
          <path d="M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5L20 17M15.5 9.5h.01" />
        )}
      </svg>
      <span className={compact ? "sr-only" : undefined}>{label}</span>
    </label>
  );
}

/**
 * One optional photo for a comment or forum post: Add photo / Take photo buttons, a preview with ×,
 * and `attach`, which wraps the form action so the phone-shrunk copy is uploaded as "photo"
 * (never the original file). The photo is dropped once the form posts successfully.
 */
export function usePhotoAttach(state: ActionState) {
  const t = copy.comments;
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");

  const clear = () =>
    setShot((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return null;
    });
  // After a successful post, drop the photo too (React's "adjust state on a new result" pattern).
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.ok && shot) {
      URL.revokeObjectURL(shot.url);
      setShot(null);
    }
  }

  const pick = async (file: File) => {
    setBusy(true);
    setFailed("");
    const blob = await shrinkCommentPhoto(file);
    setBusy(false);
    if (!blob) return setFailed(t.photoFailed);
    clear();
    setShot({ blob, url: URL.createObjectURL(blob) });
  };

  const attach = (action: (fd: FormData) => void) => (fd: FormData) => {
    if (shot) fd.set("photo", shot.blob, "photo.jpg");
    return action(fd);
  };

  const preview = shot ? (
    <div className="relative mt-3 w-fit">
      {/* A local preview (blob: URL), so next/image doesn't apply. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shot.url} alt="" className="max-h-60 rounded-xl border border-line object-contain" />
      <button
        type="button"
        onClick={clear}
        aria-label={t.removePhoto}
        className="absolute top-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-ink/70 text-ivory hover:bg-ink"
      >
        ×
      </button>
    </div>
  ) : null;

  const buttons = (compact = false) => (
    <>
      <PhotoButton label={t.addPhoto} compact={compact} disabled={busy} onPick={pick} />
      <PhotoButton label={t.takePhoto} camera compact={compact} disabled={busy} onPick={pick} />
    </>
  );

  return { attach, preview, buttons, pick, busy, hasPhoto: !!shot, error: failed || state.errors?.photo };
}

export function CommentForm({ articleId }: { articleId: string }) {
  const [state, action] = useActionState(addComment, initial);
  const ref = useResetOnSuccess(state);
  const t = copy.comments;
  const photo = usePhotoAttach(state);

  return (
    <form ref={ref} action={photo.attach(action)} className="mt-6">
      <input type="hidden" name="articleId" value={articleId} />
      <label htmlFor="comment-body" className="label">
        {t.label}
      </label>
      <textarea
        id="comment-body"
        name="body"
        rows={3}
        maxLength={2000}
        className="input"
        aria-invalid={!!state.errors?.body || undefined}
        aria-describedby={state.errors?.body ? "e-comment" : undefined}
      />
      <FieldError id="e-comment" message={state.errors?.body} />
      {photo.preview}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {photo.buttons()}
        <span className="text-[0.8125rem] text-mute" aria-live="polite">
          {photo.busy ? t.preparing : !photo.hasPhoto ? t.photoHint : ""}
        </span>
      </div>
      <FieldError id="e-comment-photo" message={photo.error} />

      <SubmitButton className="btn btn-accent btn-sm mt-3">{t.submit}</SubmitButton>
      <FormMessage state={state.ok ? {} : state} />
    </form>
  );
}

export function PostForm({
  parentId,
  variant = "web",
  fields,
  defaultBody = "",
}: {
  parentId?: string;
  variant?: "web" | "app";
  /** Text to start with, e.g. an article shared from its Share sheet (app/app/forum?share=). */
  defaultBody?: string;
  /** Admins only: the fields to choose from for a new post. */
  fields?: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(addPost, initial);
  const ref = useResetOnSuccess(state);
  const t = copy.discussion;
  const id = parentId ? `reply-${parentId}` : "post-body";
  const photo = usePhotoAttach(state);
  // The text is held here so a shared article's text clears once it's posted.
  const [draft, setDraft] = useState(defaultBody);
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) setDraft("");
  }
  const fieldPicker =
    fields && !parentId ? (
      <div className="mb-2">
        <label htmlFor={`${id}-field`} className="sr-only">
          {t.fieldLabel}
        </label>
        <select id={`${id}-field`} name="fieldId" required defaultValue="" className="input text-base">
          <option value="" disabled>
            {t.fieldLabel}
          </option>
          {fields.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <FieldError id={`${id}-field-e`} message={state.errors?.fieldId} />
      </div>
    ) : null;

  // The app's feed: a rounded box with a blue Post / Reply, like a social app.
  if (variant === "app") {
    return (
      <form ref={ref} action={photo.attach(action)} className={parentId ? "mt-2" : ""}>
        {parentId && <input type="hidden" name="parentId" value={parentId} />}
        {fieldPicker}
        <label htmlFor={id} className="sr-only">
          {parentId ? t.replyLabel : t.label}
        </label>
        <div className={`ig-input flex items-end gap-0.5 py-1 pr-1 pl-4 ${parentId ? "rounded-[22px]" : "rounded-2xl"}`}>
          <textarea
            id={id}
            name="body"
            rows={parentId ? 1 : 2}
            maxLength={2000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={parentId ? t.replyLabel : t.placeholder}
            className="max-h-40 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-base outline-none placeholder:text-mute"
          />
          {photo.buttons(true)}
          <SubmitButton className="ig-send min-h-10 rounded-full px-4 text-[0.9375rem]">{parentId ? t.reply : t.submit}</SubmitButton>
        </div>
        {photo.busy && <p className="mt-1 text-[0.8125rem] text-mute">{copy.comments.preparing}</p>}
        {photo.preview}
        <FieldError id={`${id}-e`} message={state.errors?.body} />
        <FieldError id={`${id}-photo-e`} message={photo.error} />
        <FormMessage state={state.ok ? {} : state} />
      </form>
    );
  }

  return (
    <form ref={ref} action={photo.attach(action)} className={parentId ? "mt-3" : ""}>
      {parentId && <input type="hidden" name="parentId" value={parentId} />}
      {fieldPicker}
      <label htmlFor={id} className={parentId ? "sr-only" : "label"}>
        {parentId ? t.replyLabel : t.label}
      </label>
      <textarea
        id={id}
        name="body"
        rows={parentId ? 2 : 3}
        maxLength={2000}
        placeholder={parentId ? t.replyLabel : undefined}
        className="input"
      />
      <FieldError id={`${id}-e`} message={state.errors?.body} />
      {photo.preview}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {photo.buttons()}
        {photo.busy && <span className="text-[0.8125rem] text-mute">{copy.comments.preparing}</span>}
      </div>
      <FieldError id={`${id}-photo-e`} message={photo.error} />
      <SubmitButton className={`btn btn-accent btn-sm mt-3`}>{parentId ? t.reply : t.submit}</SubmitButton>
      <FormMessage state={state.ok ? {} : state} />
    </form>
  );
}

export function ReportButton({ targetType, targetId }: { targetType: "comment" | "post"; targetId: string }) {
  const [state, action] = useActionState(reportContent, initial);
  const [open, setOpen] = useState(false);
  const t = copy.discussion;
  if (state.ok) return <p className="text-sm text-brown">{t.reported}</p>;
  return (
    <div>
      <button type="button" className="link text-sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t.report}
      </button>
      {open && (
        <form action={action} className="mt-2">
          <input type="hidden" name="targetType" value={targetType} />
          <input type="hidden" name="targetId" value={targetId} />
          <label htmlFor={`reason-${targetId}`} className="hint block">
            {t.reportReason}
          </label>
          <input id={`reason-${targetId}`} name="reason" required maxLength={500} className="input text-base" />
          <FieldError id={`reason-e-${targetId}`} message={state.errors?.reason} />
          <SubmitButton className="btn-ghost mt-2">{t.reportSubmit}</SubmitButton>
          <FormMessage state={state} />
        </form>
      )}
    </div>
  );
}

export function BlockButton({ userId, blocked }: { userId: string; blocked?: boolean }) {
  const [state, action] = useActionState(toggleBlock, initial);
  const t = copy.discussion;
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!blocked && !window.confirm(t.blockConfirm)) e.preventDefault();
      }}
    >
      <input type="hidden" name="userId" value={userId} />
      <SubmitButton className="link text-sm">{blocked ? t.unblock : t.block}</SubmitButton>
      {!state.ok && state.message && <p className="text-sm text-error">{state.message}</p>}
    </form>
  );
}

export function ShareLinks({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { name: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}` },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { name: "X", href: `https://x.com/intent/post?text=${t}&url=${u}` },
  ];
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm uppercase tracking-[0.2em] text-gold-dark">{copy.articles.share}</span>
      {links.map((l) => (
        <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer" className="btn-ghost">
          {l.name}
        </a>
      ))}
      <button
        type="button"
        className="btn-ghost"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {}
        }}
      >
        {copied ? copy.articles.copied : copy.articles.copyLink}
      </button>
    </div>
  );
}
