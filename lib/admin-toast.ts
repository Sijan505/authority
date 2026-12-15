"use client";

/**
 * The one place admin popups come from. Every admin form reports its result here
 * (through <FormMessage>), and redirecting actions arrive through the flash cookie.
 * Nothing shows unless an <AdminToaster> is mounted, so member pages are unaffected.
 */

export type ToastKind = "success" | "warning" | "error";
export type Toast = { id: number; kind: ToastKind; message: string };
type Result = { ok?: boolean; warning?: boolean; message?: string };

export const MAX_TOASTS = 3;
export const NO_CONNECTION = "No connection. Your change was not saved.";

let toasts: Toast[] = [];
let nextId = 1;
let mounted = 0;
const listeners = new Set<() => void>();
const seen = new WeakSet<object>();

function emit() {
  for (const l of listeners) l();
}

function push(kind: ToastKind, message: string) {
  if (!mounted || !message) return;
  // At most three at once: the oldest gives way.
  toasts = [...toasts, { id: nextId++, kind, message }].slice(-MAX_TOASTS);
  emit();
}

export const toast = {
  success: (message: string) => push("success", message),
  warning: (message: string) => push("warning", message),
  error: (message: string) => push("error", message),
  /** Shows the popup for a server action's result, once per result. */
  fromResult(result: Result) {
    if (!result.message || seen.has(result)) return;
    seen.add(result);
    if (result.ok && result.warning) toast.warning(result.message);
    else if (result.ok) toast.success(result.message);
    else toast.error(result.message);
  },
  dismiss(id: number) {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  },
};

export const toastStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => toasts,
  mount() {
    mounted++;
    return () => {
      mounted--;
      if (!mounted) toasts = [];
    };
  },
};

export const FLASH_COOKIE = "admin_flash";
