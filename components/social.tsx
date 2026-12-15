"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { deleteMyConciergeMessage, editMyConciergeMessage } from "@/app/actions/concierge";
import { connect, disconnect, editMessage, removeGroupMessage, respond, sendGroupMessage, sendMessage, unsendMessage } from "@/app/actions/social";
import { usePhotoAttach } from "@/components/community";
import { useAutoGrow } from "@/components/useAutoGrow";
import { MESSAGE_EDIT_MINUTES } from "@/config/site";
import { copy } from "@/content/copy";
import type { ActionState } from "@/lib/validation";

const t = copy.social;
const initial: ActionState = {};

function Submit({ className, children, name, value }: { className: string; children: React.ReactNode; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending} className={`${className} disabled:opacity-60`}>
      {children}
    </button>
  );
}

function Error({ state }: { state: ActionState }) {
  return !state.ok && state.message ? <p className="mt-1 text-sm text-error">{state.message}</p> : null;
}

/** Connect / Requested / Accept + Decline, depending on how the viewer relates to this member. `full`: full-width buttons for profile cards. */
export function ConnectButton({
  userId,
  relation,
  connectionId,
  size = "sm",
  full = false,
}: {
  userId: string;
  relation: "none" | "sent" | "received" | "connected";
  connectionId?: string;
  size?: "sm" | "lg";
  full?: boolean;
}) {
  const [cState, connectAction] = useActionState(connect, initial);
  const [rState, respondAction] = useActionState(respond, initial);
  const [dState, disconnectAction] = useActionState(disconnect, initial);
  const btn = `${size === "lg" ? "btn" : "btn btn-sm"} !rounded-lg ${full ? "w-full" : ""}`;
  const form = full ? "w-full" : "";

  if (relation === "received" && connectionId) {
    return (
      <form action={respondAction} className={`flex gap-2 ${full ? "w-full" : "flex-wrap"}`}>
        <input type="hidden" name="connectionId" value={connectionId} />
        <Submit className={`${btn} ${full ? "flex-1 !px-2" : ""}`} name="decision" value="accept">
          {t.accept}
        </Submit>
        <Submit className={`${btn} btn-alt ${full ? "flex-1 !px-2" : ""}`} name="decision" value="decline">
          {t.decline}
        </Submit>
        <Error state={rState} />
      </form>
    );
  }
  if (relation === "sent") {
    return (
      <form action={disconnectAction} className={form}>
        <input type="hidden" name="userId" value={userId} />
        <Submit className={`${btn} btn-alt`}>{t.requested}</Submit>
        <Error state={dState} />
      </form>
    );
  }
  if (relation === "connected") return null;
  return (
    <form action={connectAction} className={form}>
      <input type="hidden" name="userId" value={userId} />
      <Submit className={btn}>{t.connect}</Submit>
      <Error state={cState} />
    </form>
  );
}

/** Small text button: withdraw a request or remove a connection. */
export function DisconnectButton({ userId, label, confirm }: { userId: string; label: string; confirm?: string }) {
  const [state, action] = useActionState(disconnect, initial);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <input type="hidden" name="userId" value={userId} />
      <Submit className="link text-sm">{label}</Submit>
      <Error state={state} />
    </form>
  );
}

/** The message box at the bottom of a conversation. Enter sends; Shift+Enter adds a line. */
export function MessageComposer({ to }: { to?: string }) {
  // Without a recipient it posts to the members' group chat.
  const [state, action] = useActionState(to ? sendMessage : sendGroupMessage, initial);
  const placeholder = to ? t.write : copy.group.write;
  const formRef = useRef<HTMLFormElement>(null);
  const photo = usePhotoAttach(state);
  const box = useAutoGrow({ trackComposer: true });

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={photo.attach(action)} className="app-composer fixed inset-x-0 z-30 bg-ivory/95 px-3 py-2.5 backdrop-blur">
      {to && <input type="hidden" name="to" value={to} />}
      {(photo.preview || photo.busy) && (
        <div className="mx-auto mb-1 max-w-xl px-1">
          {photo.busy ? <p className="text-[0.8125rem] text-mute">{copy.comments.preparing}</p> : photo.preview}
        </div>
      )}
      <div className="ig-input mx-auto flex max-w-xl items-end gap-0.5 rounded-[24px] py-1 pr-1 pl-4">
        <label htmlFor="m-body" className="sr-only">
          {placeholder}
        </label>
        <textarea
          ref={box}
          id="m-body"
          name="body"
          rows={1}
          maxLength={2000}
          placeholder={placeholder}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !window.matchMedia("(pointer: coarse)").matches) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          className="max-h-32 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-base outline-none placeholder:text-mute"
        />
        {photo.buttons(true)}
        <Submit className="ig-send min-h-10 rounded-full px-4 text-[0.9375rem]">{t.send}</Submit>
      </div>
      <Error state={state} />
      {photo.error && <p className="mx-auto mt-1 max-w-xl text-sm text-error">{photo.error}</p>}
    </form>
  );
}

const TZ = "Asia/Kathmandu";
const sentLabel = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  return `${day} · ${time}`;
};

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and some in-app web views: copy through a hidden text box.
    const box = document.createElement("textarea");
    box.value = text;
    box.setAttribute("readonly", "");
    box.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  }
}

/**
 * Wraps a message bubble with Instagram-style actions. Long-press it (or right-click, or the
 * ⋯ button on a computer) for a sheet showing when it was sent, with Copy (any message), Edit
 * (your own, within MESSAGE_EDIT_MINUTES), Unsend (your own) and, for admins in the group, Remove.
 */
export function MessageMenu({
  kind,
  messageId,
  body,
  sentAt,
  mine,
  canCopy = true,
  canRemove = false,
  readOnly = false,
  className = "",
  children,
}: {
  kind: "dm" | "group" | "concierge";
  messageId: string;
  body: string;
  sentAt: string;
  mine: boolean;
  canCopy?: boolean;
  canRemove?: boolean;
  /** Copy only, no Edit / Unsend / Remove (e.g. the team's messages or the original request). `mine` then only sets the side. */
  readOnly?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const editBox = useAutoGrow({ on: editing });
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const press = useRef<number | null>(null);

  // Escape closes the sheet; the page behind it doesn't scroll while it's open.
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  if (!mine && !canRemove && !canCopy) return <div className={className}>{children}</div>;

  const openMenu = () => {
    setCanEdit(!readOnly && mine && Date.now() - Date.parse(sentAt) < MESSAGE_EDIT_MINUTES * 60_000);
    setError(null);
    navigator.vibrate?.(10);
    setOpen(true);
  };
  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current);
    press.current = null;
  };
  const run = (fn: () => Promise<{ ok?: boolean; message?: string }>, after?: () => void) =>
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        setOpen(false);
        after?.();
      } else setError(res.message ?? copy.errors.generic);
    });

  const doCopy = async () => {
    const ok = await copyText(body);
    setOpen(false);
    if (ok) setCopied(true);
  };
  const unsend = () => {
    if (kind === "concierge") {
      if (!window.confirm(t.deleteConfirm)) return;
      run(() => deleteMyConciergeMessage({ messageId }));
      return;
    }
    if (!window.confirm(t.unsendConfirm)) return;
    run(() => unsendMessage({ kind, messageId }));
  };
  const remove = () => {
    if (!window.confirm(copy.group.removeConfirm)) return;
    const fd = new FormData();
    fd.set("messageId", messageId);
    run(() => removeGroupMessage(initial, fd));
  };
  const save = (form: HTMLFormElement) => {
    const next = String(new FormData(form).get("body") ?? "").trim();
    run(() => (kind === "concierge" ? editMyConciergeMessage({ messageId, body: next }) : editMessage({ kind, messageId, body: next })), () => setEditing(false));
  };

  if (editing) {
    return (
      <form
        className={`w-80 max-w-[85%] ${mine ? "ml-auto" : ""}`}
        onSubmit={(e) => {
          e.preventDefault();
          save(e.currentTarget);
        }}
      >
        <label htmlFor={`edit-${messageId}`} className="mb-1 block px-3 text-[0.75rem] font-medium text-mute">
          {t.editing}
        </label>
        <textarea
          id={`edit-${messageId}`}
          name="body"
          ref={editBox}
          defaultValue={body}
          rows={1}
          maxLength={2000}
          required
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
            if (e.key === "Enter" && !e.shiftKey && !window.matchMedia("(pointer: coarse)").matches) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          className="ig-input max-h-48 w-full resize-none rounded-[22px] px-4 py-2.5 text-base"
        />
        <div className="mt-1.5 flex justify-end gap-1">
          <button type="button" onClick={() => setEditing(false)} className="min-h-9 rounded-full px-4 text-sm text-mute hover:text-ink">
            {t.cancel}
          </button>
          <button type="submit" disabled={pending} className="ig-send min-h-9 rounded-full px-4 text-sm disabled:opacity-60">
            {t.save}
          </button>
        </div>
        {error && <p className="mt-1 text-right text-sm text-error">{error}</p>}
      </form>
    );
  }

  const item = "flex w-full items-center justify-between px-5 py-3.5 text-left text-[1rem] disabled:opacity-50";

  return (
    <div
      className={`group relative ${className}`}
      onContextMenu={(e) => {
        e.preventDefault();
        openMenu();
      }}
      onTouchStart={() => {
        cancelPress();
        press.current = window.setTimeout(openMenu, 420);
      }}
      onTouchEnd={cancelPress}
      onTouchMove={cancelPress}
    >
      <div className={`transition-transform duration-150 ${open ? "scale-[0.97]" : ""}`}>{children}</div>
      <button
        type="button"
        aria-label={t.moreActions}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openMenu}
        className={`absolute top-1/2 hidden h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-mute opacity-0 group-hover:opacity-100 hover:bg-ink/5 hover:text-ink focus-visible:opacity-100 [@media(pointer:fine)]:grid ${
          mine ? "right-full mr-1" : "left-full ml-1"
        }`}
      >
        ⋯
      </button>

      {open &&
        createPortal(
          <div className="ig-sheet-backdrop fixed inset-0 z-[70] flex flex-col justify-end" onPointerDown={(e) => e.target === e.currentTarget && setOpen(false)}>
            <div role="dialog" aria-modal="true" aria-label={t.moreActions} className="ig-sheet mx-auto w-full max-w-md px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
              {/* The message itself, lifted above the actions. */}
              <div className={`mb-3 flex ${mine ? "justify-end" : "justify-start"}`}>
                <p className={`ig-bubble ${mine ? "ig-mine" : "ig-theirs"} ig-single max-w-[85%] break-words whitespace-pre-line shadow-lg`}>
                  <span className="line-clamp-6">{body}</span>
                </p>
              </div>
              <div className="overflow-hidden rounded-2xl bg-paper text-ink shadow-xl">
                <p className="border-b border-line px-5 py-3 text-center text-[0.8125rem] text-mute">
                  {t.sent} {sentLabel(sentAt)}
                </p>
                <div className="divide-y divide-line">
                  {canCopy && (
                    <button type="button" onClick={doCopy} className={item}>
                      {t.copy} <CopyIcon />
                    </button>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setOpen(false);
                        setEditing(true);
                      }}
                      className={item}
                    >
                      {t.edit} <EditIcon />
                    </button>
                  )}
                  {mine && !readOnly && (
                    <button type="button" disabled={pending} onClick={unsend} className={`${item} text-error`}>
                      {kind === "concierge" ? t.delete : t.unsend} <TrashIcon />
                    </button>
                  )}
                  {!mine && canRemove && !readOnly && (
                    <button type="button" disabled={pending} onClick={remove} className={`${item} text-error`}>
                      {copy.group.remove} <TrashIcon />
                    </button>
                  )}
                </div>
                {error && <p className="px-5 pb-3 text-sm text-error">{error}</p>}
              </div>
              <button type="button" onClick={() => setOpen(false)} className="mt-2 w-full rounded-2xl bg-paper py-3.5 text-[1rem] font-medium text-ink shadow-xl">
                {t.cancel}
              </button>
            </div>
          </div>,
          document.body,
        )}
      {copied &&
        createPortal(
          <div role="status" className="ig-toast fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[70] flex justify-center">
            <span className="rounded-full bg-ink px-4 py-2 text-sm text-ivory shadow-lg">{t.copied}</span>
          </div>,
          document.body,
        )}
    </div>
  );
}

function SheetIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 opacity-80" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const CopyIcon = () => <SheetIcon d="M9 9h10v11H9zM5 15V4h10" />;
const EditIcon = () => <SheetIcon d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />;
const TrashIcon = () => <SheetIcon d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />;

/** Re-reads the screen every few seconds while it is visible, so new messages appear. */
export function LiveRefresh({ every = 4000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && router.refresh();
    const id = window.setInterval(tick, every);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router, every]);
  return null;
}

/** Keeps a conversation scrolled to the newest message: on open, and when one arrives while you're near the bottom. */
export function ScrollToEnd({ count }: { count: number }) {
  const first = useRef(true);
  useEffect(() => {
    const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 240;
    if (first.current || nearBottom) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: first.current ? "auto" : "smooth" });
    first.current = false;
  }, [count]);
  return null;
}
