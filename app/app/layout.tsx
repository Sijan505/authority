import type { Metadata, Viewport } from "next";
import { AppGate } from "@/components/AppGate";
import { AppIntro } from "@/components/AppIntro";
import { NoZoom } from "@/components/NoZoom";
import { OfflineBanner } from "@/components/OfflineBanner";
import { canOpenApp, getViewer } from "@/lib/access";
import { themeScript } from "@/lib/app-theme";
import { chatBgScript } from "@/lib/chat-background";
import { cardFor } from "@/lib/member-card";

export const metadata: Metadata = { title: { default: "App", template: "%s · Authority" } };

// The status bar matches the app's editorial paper (lib/app-theme.ts for dark). The app stays
// at 1:1 like a native app: no pinch or focus zoom (components/NoZoom.tsx for iPhone pinches).
export const viewport: Viewport = {
  themeColor: "#fcfbf0",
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
      {/* Light or dark, before anything is drawn (components/AppTheme.tsx). */}
      <script dangerouslySetInnerHTML={{ __html: themeScript + chatBgScript }} />
      <NoZoom />
      <OfflineBanner />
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
