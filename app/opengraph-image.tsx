import { ImageResponse } from "next/og";

// The preview card shown when a link to the site or app is shared (WhatsApp, iMessage, Messenger…).
// Without it, apps pick the first large image on the page, which was the founder's photo.
export const alt = "Authority";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #fcfbf0 0%, #f5efd8 100%)",
          color: "#3b1d14",
        }}
      >
        <svg width="220" height="220" viewBox="0 0 48 48">
          <path
            d="M23.5 42.1C23.3 29 22.8 14.9 22.9 5.9C28.4 14.3 38.9 26.6 45.4 35.4C34.3 29.6 15.5 27.2 2.4 32.5C17.8 23.1 36.6 13.7 45.4 9.3C38.9 14.3 28.4 26.6 25.2 41.7"
            fill="none"
            stroke="#3b1d14"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div style={{ marginTop: 40, fontSize: 84, letterSpacing: 28, paddingLeft: 28, color: "#3b1d14" }}>AUTHORITY</div>
      </div>
    ),
    { ...size },
  );
}
