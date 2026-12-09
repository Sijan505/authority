import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { canOpenApp, getViewer } from "@/lib/access";

export const metadata: Metadata = { title: "Members only" };

/** Where unverified accounts land; the app layout draws the gate (components/AppGate.tsx) over it. */
export default async function LockedPage() {
  // Verified since? Straight into the app.
  if (canOpenApp(await getViewer())) redirect("/app");
  return null;
}
