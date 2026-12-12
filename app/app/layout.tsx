import type { Metadata, Viewport } from "next";
import { AppGate } from "@/components/AppGate";
import { AppIntro } from "@/components/AppIntro";
import { NoZoom } from "@/components/NoZoom";
import { canOpenApp, getViewer } from "@/lib/access";
import { THEME_COLOR, themeScript } from "@/lib/app-theme";
import { cardFor } from "@/lib/member-card";

export const metadata: Metadata = { title: { default: "App", template: "%s · Authority" } };

// The status bar matches the app's velvet maroon (lib/app-theme.ts). The app stays
// at 1:1 like a native app: no pinch or focus zoom (components/NoZoom.tsx for iPhone pinches).
export const viewport: Viewport = {
  themeColor: THEME_COLOR,
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

/** The installed app: its own header per screen, the bottom tab bar (root layout) and its own intro. */
export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const viewer = await getViewer();
  // Anyone can install the app, but it only opens for members an admin has verified (and admins).
  const open = canOpenApp(viewer);
  const card = open ? await cardFor(viewer) : null;

  return (
    <div className="app-shell min-h-svh bg-ivory">
      {/* The velvet look, before anything is drawn (lib/app-theme.ts). */}
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <NoZoom />
      {open ? (
        <>
          <AppIntro card={card} />
          {children}
        </>
      ) : (
        <AppGate viewer={viewer} />
      )}
    </div>
  );
}
