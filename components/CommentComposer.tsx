"use client";

import { useActionState, useRef, useState } from "react";
import { addComment } from "@/app/actions/community";
import { usePhotoAttach } from "@/components/community";
import { FieldError } from "@/components/forms";
import { copy } from "@/content/copy";
import type { ActionState } from "@/lib/validation";

const EMOJI = ["❤️", "🙌", "🔥", "😮", "👏"];
const t = copy.comments;

/** The comments screen's composer: quick emoji, "Add a comment…", a photo, and Post. */
export function CommentComposer({ articleId }: { articleId: string }) {
  const [state, action, pending] = useActionState(addComment, {} as ActionState);
  const photo = usePhotoAttach(state);
  const [text, setText] = useState("");
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) setText("");
  }
  const box = useRef<HTMLTextAreaElement>(null);

  // Put the emoji where the cursor is.
  const insert = (e: string) => {
    const el = box.current;
    const at = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? at;
    setText(text.slice(0, at) + e + text.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + e.length, at + e.length);
    });
  };

  return (
    <form action={photo.attach(action)} className="cm-comp">
      <div className="mx-auto max-w-xl">
        <input type="hidden" name="articleId" value={articleId} />
        <div className="mb-2 flex justify-center gap-3.5">
          {EMOJI.map((e) => (
            <button key={e} type="button" onClick={() => insert(e)} aria-label={t.emoji(e)} className="text-[1.125rem] leading-none">
              {e}
            </button>
          ))}
        </div>
        {photo.preview}
        <div className="flex items-end gap-2">
          <label htmlFor="cm-input" className="sr-only">
            {t.label}
          </label>
          <div className="cm-in">
            <textarea
              id="cm-input"
              ref={box}
              name="body"
              rows={1}
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.placeholder}
              aria-invalid={!!state.errors?.body || undefined}
              aria-describedby={state.errors?.body ? "e-cm" : undefined}
              className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-[0.875rem] outline-none placeholder:text-mute/70"
            />
            {photo.buttons(true)}
          </div>
          <button type="submit" disabled={pending || photo.busy || (!text.trim() && !photo.hasPhoto)} className="h-10 px-1 text-[0.875rem] font-bold text-tika disabled:opacity-40">
            {t.post}
          </button>
        </div>
        {photo.busy && <p className="mt-1 text-[0.8125rem] text-mute">{t.preparing}</p>}
        <FieldError id="e-cm" message={state.errors?.body} />
        <FieldError id="e-cm-photo" message={photo.error} />
        {!state.ok && state.message && <p className="mt-1 text-[0.8125rem] text-error">{state.message}</p>}
      </div>
    </form>
  );
}
