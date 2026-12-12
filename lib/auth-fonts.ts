import { Cinzel, Cormorant_Garamond } from "next/font/google";

// The website's and the sign-in screen's fonts (app/layout.tsx, components/AuthPanel.tsx): Cinzel's carved Roman
// capitals for the wordmark, labels and button; Cormorant Garamond for reading and typing.

export const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});
