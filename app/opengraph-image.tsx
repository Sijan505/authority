import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { copy } from "@/content/copy";

// The preview card shown when a link to the site or app is shared (WhatsApp, iMessage, Messenger…).
// Without it, apps pick the first large image on the page, which was the founder's photo.
// Velvet and antique gold, like the website and the sign-in screen: the star in a gold ring,
// AUTHORITY in Cinzel gold foil and the tagline in Cormorant Garamond italic (assets/fonts).
export const alt = "Authority";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const STAR =
  "M23.5 42.1C23.3 29 22.8 14.9 22.9 5.9C28.4 14.3 38.9 26.6 45.4 35.4C34.3 29.6 15.5 27.2 2.4 32.5C17.8 23.1 36.6 13.7 45.4 9.3C38.9 14.3 28.4 26.6 25.2 41.7";
const GOLD = "#d6b06a";
const FOIL = "linear-gradient(180deg, #faeac0 0%, #e0bd74 40%, #b8893a 75%, #8e6526 100%)";

export default async function OpengraphImage() {
  const [cinzel, cormorant] = await Promise.all([
    readFile(join(process.cwd(), "assets/fonts/cinzel-500.ttf")),
    readFile(join(process.cwd(), "assets/fonts/cormorant-garamond-500-italic.ttf")),
  ]);
  const rule = (dir: "left" | "right") => (
    <div
      style={{
        width: 170,
        height: 2,
        background: `linear-gradient(${dir === "left" ? "90deg" : "270deg"}, rgba(214,176,106,0), rgba(214,176,106,0.6))`,
      }}
    />
  );
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(ellipse at 50% 30%, #6a1626 0%, #3f0b16 50%, #22060c 100%)",
        }}
      >
        {/* The faint gold lattice. */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            opacity: 0.08,
            backgroundImage: `repeating-linear-gradient(45deg, ${GOLD} 0px, ${GOLD} 1px, transparent 1px, transparent 26px), repeating-linear-gradient(-45deg, ${GOLD} 0px, ${GOLD} 1px, transparent 1px, transparent 26px)`,
          }}
        />
        {/* A double gold frame. */}
        <div style={{ position: "absolute", top: 28, left: 28, right: 28, bottom: 28, display: "flex", border: "1px solid rgba(214,176,106,0.5)" }} />
        <div style={{ position: "absolute", top: 36, left: 36, right: 36, bottom: 36, display: "flex", border: "1px solid rgba(214,176,106,0.18)" }} />

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 34 }}>
            {rule("left")}
            <div
              style={{
                width: 132,
                height: 132,
                borderRadius: 999,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "2px solid rgba(214,176,106,0.6)",
                boxShadow: "0 0 0 8px rgba(214,176,106,0.08), 0 0 60px rgba(214,176,106,0.3)",
              }}
            >
              <svg width="70" height="70" viewBox="0 0 48 48">
                <path d={STAR} fill="none" stroke={GOLD} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            {rule("right")}
          </div>
          <div
            style={{
              marginTop: 44,
              fontFamily: "Cinzel",
              fontSize: 112,
              letterSpacing: 22,
              paddingLeft: 22,
              backgroundImage: FOIL,
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            AUTHORITY
          </div>
          <div style={{ marginTop: 10, fontFamily: "Cormorant", fontStyle: "italic", fontSize: 40, color: "rgba(247,236,217,0.78)" }}>
            {copy.brand.tagline}
          </div>
          <div style={{ marginTop: 34, fontFamily: "Cinzel", fontSize: 20, letterSpacing: 9, paddingLeft: 9, color: GOLD }}>
            MEMBERS ONLY · NEPAL
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Cinzel", data: cinzel, style: "normal", weight: 500 },
        { name: "Cormorant", data: cormorant, style: "italic", weight: 500 },
      ],
    },
  );
}
