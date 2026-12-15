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
}: {
  name: string | null;
  image: string | null;
  size?: number;
}) {
  const initial = (name ?? "A").trim().charAt(0).toUpperCase() || "A";
  const [state, setState] = useState<{
    src: string | null;
    status: "loading" | "loaded" | "failed";
  }>({ src: image, status: "loading" });
  // A new photo URL (the member changed it) starts loading afresh.
  const status = state.src === image ? state.status : "loading";
  if (state.src !== image) setState({ src: image, status: "loading" });

  return (
    <span
      className="relative inline-block shrink-0 overflow-hidden rounded-full border border-gold/40 bg-gold-pale"
      style={{ width: size, height: size }}
    >
      <span
        className="grid h-full w-full place-items-center font-serif text-tika"
        style={{ fontSize: size * 0.42 }}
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
