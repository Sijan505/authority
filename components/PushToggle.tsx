"use client";

import { useEffect, useState } from "react";
import { removePushSubscription, savePushSubscription } from "@/app/actions/social";
import { copy } from "@/content/copy";

const t = copy.social.push;
const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

/** The VAPID public key as the bytes pushManager.subscribe expects. */
function keyBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

/** Registers the service worker once, wherever the app runs. */
export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => null);
}

type State = "loading" | "unsupported" | "iphone" | "denied" | "off" | "on";

/** An iPhone or iPad. */
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/** Opened from the Home Screen (installed), not in a browser tab. */
const isInstalled = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** Whether this device can get notifications, and if not, why (for the messages in Account). */
export async function deviceState(): Promise<Exclude<State, "loading">> {
  // Apple allows web notifications only in the app added to the Home Screen.
  if (isIos() && !isInstalled()) return "iphone";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await registerServiceWorker();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

/** Set when the member turns notifications off themselves, so the app never turns them back on. */
const OFF_KEY = "authority-push-off";
/** Set once this visit has saved the phone's subscription, so it isn't sent on every screen. */
const SYNCED_KEY = "authority-push-synced";

const pushSupported = () => !!KEY && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/**
 * Turns notifications on for this phone: asks for permission if it hasn't been given (the browser
 * shows its prompt only during a tap, so call this from one), subscribes, and saves the
 * subscription. Notification.requestPermission is the first call, so it stays inside the tap.
 */
async function subscribeThisPhone(): Promise<State> {
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const reg = await registerServiceWorker();
  if (!reg) return "unsupported";
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
  const res = await savePushSubscription(sub.toJSON());
  if (!res.ok) return "off";
  try {
    localStorage.removeItem(OFF_KEY);
    sessionStorage.setItem(SYNCED_KEY, "1");
  } catch {}
  return "on";
}

/**
 * Notifications come on by themselves for a signed-in member or admin, wherever the browser can
 * show them (Chrome, Safari on a Mac, the iPhone app added to the Home Screen): straight away if
 * notifications are already allowed (and the subscription is re-saved, so it's never lost), or at
 * their first tap otherwise, when the browser asks "Allow notifications?". Not if they turned them
 * off in Account, and never again once they've said no to the browser's question.
 */
export function useAutoPush(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !pushSupported()) return;
    try {
      if (localStorage.getItem(OFF_KEY) || sessionStorage.getItem(SYNCED_KEY)) return;
    } catch {}
    if (Notification.permission === "granted") {
      subscribeThisPhone().catch(() => {});
      return;
    }
    if (Notification.permission !== "default") return;
    const onTap = () => {
      stop();
      subscribeThisPhone().catch(() => {});
    };
    const stop = () => window.removeEventListener("click", onTap, true);
    window.addEventListener("click", onTap, true);
    return stop;
  }, [enabled]);
}

/**
 * Signing out: this device stops getting the person's notifications (the server forgets it and the
 * browser drops the subscription), so the next person to use it never sees them. It is not marked
 * "turned off", so the next member to sign in here gets notifications again as usual.
 */
export async function forgetThisPhone() {
  try {
    sessionStorage.removeItem(SYNCED_KEY);
  } catch {}
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    await removePushSubscription(sub.endpoint).catch(() => {});
    await sub.unsubscribe();
  } catch {}
}

/** "Turn on notifications" for this phone, with the current state. */
export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    deviceState().then(setState, () => setState("unsupported"));
  }, []);

  const turnOn = async () => {
    setBusy(true);
    try {
      setState(await subscribeThisPhone());
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      try {
        localStorage.setItem(OFF_KEY, "1");
        sessionStorage.removeItem(SYNCED_KEY);
      } catch {}
      setState("off");
    } finally {
      setBusy(false);
    }
  };

  if (state === "loading") return null;
  return (
    <section>
      <h2 className="font-medium">{t.heading}</h2>
      <p className="mt-0.5 text-[0.8125rem] text-mute">{state === "on" ? t.enabled : state === "denied" ? t.denied : state === "iphone" ? t.iphone : state === "unsupported" ? t.unsupported : t.body}</p>
      {state === "off" && (
        <button type="button" onClick={turnOn} disabled={busy} className="btn btn-sm mt-3 w-full !rounded-full">
          {t.on}
        </button>
      )}
      {state === "on" && (
        <button type="button" onClick={turnOff} disabled={busy} className="btn btn-alt btn-sm mt-3 w-full !rounded-full">
          {t.off}
        </button>
      )}
    </section>
  );
}
