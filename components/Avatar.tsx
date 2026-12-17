"use client";

import { useState } from "react";

/**
 * A member's photo on a pale disc. Their initial shows at once and stays underneath while the
 * photo loads, then the photo fades in over it. If the photo can't be loaded, the initial stays,
 * never a broken-image icon.
 */
export function Avatar({
  name,
  image,
  size = 48,
  tone = "light",
  shape = "round",
}: {
  name: string | null;
  image: string | null;
  size?: number;
  /** "dark": a deep brown disc with two gold initials, for directory lists. */
  tone?: "light" | "dark";
  /** "square": a rounded square, as on the Account screen. */
  shape?: "round" | "square";
}) {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const initial =
    tone === "dark" && words.length > 1
      ? (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase()
      : (words[0]?.charAt(0).toUpperCase() ?? "A");
  const [state, setState] = useState<{
    src: string | null;
    status: "loading" | "loaded" | "failed";
  }>({ src: image, status: "loading" });
  // A new photo URL (the member changed it) starts loading afresh.
  const status = state.src === image ? state.status : "loading";
  if (state.src !== image) setState({ src: image, status: "loading" });

  return (
    <span
      className={`relative inline-block shrink-0 overflow-hidden ${shape === "square" ? "rounded-[30%]" : "rounded-full"} ${tone === "dark" ? "bg-[#3b1a12]" : "border border-gold/40 bg-gold-pale"}`}
      style={{ width: size, height: size }}
    >
      <span
        className={`grid h-full w-full place-items-center font-serif ${tone === "dark" ? "text-[#e2b65a]" : "text-tika"}`}
        style={{ fontSize: size * (tone === "dark" && words.length > 1 ? 0.36 : 0.42) }}
        aria-hidden={image && status === "loaded" ? true : undefined}
      >
        {initial}
      </span>
      {image && status !== "failed" && (
        // Uploaded photos come from /api/photo; older Google photos from their host.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          width={size}
          height={size}
          decoding="async"
          referrerPolicy="no-referrer"
          // A photo can finish (or fail) before React hydrates, and then its events are missed.
          ref={(el) => {
            if (el?.complete && status === "loading")
              setState({
                src: image,
                status: el.naturalWidth > 0 ? "loaded" : "failed",
              });
          }}
          onLoad={() => setState({ src: image, status: "loaded" })}
          onError={() => setState({ src: image, status: "failed" })}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${status === "loaded" ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </span>
  );
}
