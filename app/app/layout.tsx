import type { Metadata, Viewport } from "next";
import { AppGate } from "@/components/AppGate";
import { AppIntro } from "@/components/AppIntro";
import { canOpenApp, getViewer } from "@/lib/access";
import { themeScript } from "@/lib/app-theme";
import { cardFor } from "@/lib/member-card";

export const metadata: Metadata = { title: { default: "App", template: "%s · Authority" } };

// The status bar matches the app's editorial paper (lib/app-theme.ts for dark).
export const viewport: Viewport = { themeColor: "#f6f4ef", viewportFit: "cover" };

/** The installed app: its own header per screen, the bottom tab bar (root layout) and its own intro. */
export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const viewer = await getViewer();
  // Anyone can install the app, but it only opens for members an admin has verified (and admins).
  const open = canOpenApp(viewer);
  const card = open ? await cardFor(viewer) : null;

  return (
    <div className="app-shell min-h-svh bg-ivory">
      {/* Light or dark, before anything is drawn (components/AppTheme.tsx). */}
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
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
