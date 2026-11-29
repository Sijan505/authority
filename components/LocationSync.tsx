"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const COOKIE = "authority_loc"; // read by lib/places/service.ts
const ASKED = "authority_loc_asked";

type State = "idle" | "on" | "denied" | "unavailable";

/**
 * Shares the browser's position with the server for distances, when the browser grants it.
 * Stored as a short-lived cookie, rounded to about 100 m. Without it, distances are from
 * the city centre.
 */
export function LocationSync({ hasLocation, labels }: { hasLocation: boolean; labels: { use: string; denied: string; unavailable: string } }) {
  const router = useRouter();
  const [state, setState] = useState<State>(hasLocation ? "on" : "idle");

  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    const locate = () =>
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const v = `${pos.coords.latitude.toFixed(3)},${pos.coords.longitude.toFixed(3)}`;
          document.cookie = `${COOKIE}=${encodeURIComponent(v)}; path=/; max-age=1800; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
          setState("on");
          if (!hasLocation) router.refresh();
        },
        (err) => {
          document.cookie = `${COOKIE}=; path=/; max-age=0`;
          setState(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
          if (hasLocation) router.refresh();
        },
        { maximumAge: 300_000, timeout: 10_000 },
      );

    let asked = false;
    try {
      asked = sessionStorage.getItem(ASKED) === "1";
      sessionStorage.setItem(ASKED, "1");
    } catch {}

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((p) => {
          // Already granted: refresh silently. Not decided yet: ask once per visit.
          if (p.state === "granted" || (p.state === "prompt" && !asked)) locate();
          else if (p.state === "denied") {
            setState("denied");
            if (hasLocation) {
              document.cookie = `${COOKIE}=; path=/; max-age=0`;
              router.refresh();
            }
          }
        })
        .catch(() => !asked && locate());
    } else if (!asked) locate();
  }, [hasLocation, router]);

  if (state === "on") return null;
  if (state === "denied" || state === "unavailable") return <p className="text-[0.8125rem] text-mute">{state === "denied" ? labels.denied : labels.unavailable}</p>;
  return (
    <button
      type="button"
      className="text-[0.75rem] font-semibold tracking-[0.16em] text-tika uppercase underline-offset-4 hover:underline"
      onClick={() =>
        navigator.geolocation?.getCurrentPosition(
          (pos) => {
            const v = `${pos.coords.latitude.toFixed(3)},${pos.coords.longitude.toFixed(3)}`;
            document.cookie = `${COOKIE}=${encodeURIComponent(v)}; path=/; max-age=1800; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
            setState("on");
            router.refresh();
          },
          (err) => setState(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
        )
      }
    >
      {labels.use}
    </button>
  );
}
