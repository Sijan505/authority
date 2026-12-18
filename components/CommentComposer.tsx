"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addComment } from "@/app/actions/community";
import { REPLY_EVENT, type ReplyDetail } from "@/components/CommentItem";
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
  const [replyTo, setReplyTo] = useState<ReplyDetail | null>(null);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) {
      setText("");
      setReplyTo(null);
    }
  }
  const box = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // The bar is fixed to the bottom; the screen leaves room for its height (.cm-page).
  useEffect(() => {
    const form = formRef.current;
    if (!form || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty("--cm-h", `${form.offsetHeight}px`));
    ro.observe(form);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--cm-h");
    };
  }, []);

  // Reply on a comment: answer that person, starting with their first name.
  useEffect(() => {
    const onReply = (e: Event) => {
      const d = (e as CustomEvent<ReplyDetail>).detail;
      setReplyTo(d);
      const first = d.name.trim().split(/\s+/)[0];
      setText((v) => (v.trim() ? v : first ? `@${first} ` : ""));
      requestAnimationFrame(() => {
        const el = box.current;
        el?.focus();
        el?.setSelectionRange(el.value.length, el.value.length);
      });
    };
    window.addEventListener(REPLY_EVENT, onReply);
    return () => window.removeEventListener(REPLY_EVENT, onReply);
  }, []);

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
    <form ref={formRef} action={photo.attach(action)} className="cm-comp">
      <div className="mx-auto max-w-xl">
        <input type="hidden" name="articleId" value={articleId} />
        {replyTo && <input type="hidden" name="replyTo" value={replyTo.id} />}
        {replyTo && (
          <p className="mb-2 flex items-center justify-between px-0.5 text-[0.71875rem] text-mute">
            <span>
              {t.replyingTo} <b className="text-ink">{replyTo.name}</b>
            </span>
            <button
              type="button"
              className="font-bold text-tika"
              onClick={() => {
                setReplyTo(null);
                setText("");
              }}
            >
              {t.cancelReply}
            </button>
          </p>
        )}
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
              className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-base outline-none placeholder:text-mute/70"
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
