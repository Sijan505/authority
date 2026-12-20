import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Newsreader, Tiro_Devanagari_Hindi } from "next/font/google";
import { cinzel, cormorant } from "@/lib/auth-fonts";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { Analytics } from "@/components/Analytics";
import { AppTabBar } from "@/components/AppTabBar";
import { InquiryForm } from "@/components/Inquiry";
import { HAS_ACCOUNT_KEY } from "@/config/site";
import { InstallGuide } from "@/components/InstallGuide";
import { SiteHeader } from "@/components/SiteChrome";
import { UpdateBanner } from "@/components/UpdateBanner";
import { copy } from "@/content/copy";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  display: "swap",
});

const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const tiro = Tiro_Devanagari_Hindi({
  variable: "--font-tiro",
  subsets: ["devanagari"],
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: copy.meta.title, template: "%s · Authority" },
  description: copy.meta.description,
  openGraph: { title: copy.meta.title, description: copy.meta.description, siteName: "Authority", type: "website" },
  twitter: { card: "summary_large_image", title: copy.meta.title, description: copy.meta.description },
  // Opened from the home screen, the app runs full screen with no browser or address bar: iPhone reads
  // these (older iPhones only the apple- tag), other phones the manifest's "display": "standalone".
  appleWebApp: { capable: true, title: "Authority", statusBarStyle: "default" },
  other: { "apple-mobile-web-app-capable": "yes" },
};

// viewport-fit=cover lets the app's header and tab bar pad for the iPhone notch and home
// indicator with env(safe-area-inset-*); without it those insets are always 0.
export const viewport: Viewport = {
  themeColor: "#fcfbf0",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
  // No zooming: tapping a tab or the comment box must never zoom the page.
  maximumScale: 1,
  userScalable: false,
};

const HAS_ACCOUNT_SCRIPT = `try{if(localStorage.getItem("${HAS_ACCOUNT_KEY}"))document.documentElement.classList.add("has-account")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning className={`${newsreader.variable} ${hanken.variable} ${tiro.variable} ${cinzel.variable} ${cormorant.variable} antialiased`}>
      <body className="flex min-h-svh flex-col">
        {/* Someone who has signed in on this browser has an account: "Register your interest" stays
            hidden for them (globals.css .has-account), before the page even paints. */}
        <script dangerouslySetInnerHTML={{ __html: HAS_ACCOUNT_SCRIPT }} />
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-ivory focus:p-2 focus:text-ink">
          Skip to content
        </a>
        {/* Without JS nothing would mark scroll reveals as shown, so show them outright. */}
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        <SiteHeader />
        <div id="main" className="flex-1">
          {children}
        </div>
        <AppTabBar />
        <UpdateBanner version={process.env.VERCEL_DEPLOYMENT_ID ?? "dev"} />
        <InquiryForm />
        <InstallGuide />
        <Analytics />
        <VercelAnalytics />
      </body>
    </html>
  );
}
