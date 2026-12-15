import "server-only";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { AccessError } from "@/lib/access";
import type { ActionState } from "@/lib/validation";

/**
 * A popup message for an admin action that redirects or returns nothing.
 * The admin toaster reads the cookie in the browser, shows it once and clears it.
 */
export async function flash(kind: "success" | "warning" | "error", message: string) {
  (await cookies()).set("admin_flash", JSON.stringify({ kind, message }), {
    path: "/",
    maxAge: 60,
    sameSite: "lax",
    httpOnly: false,
  });
}

/** Hands a plain form action's result to the admin popup. */
export async function flashResult(result: ActionState) {
  if (!result.message) return;
  await flash(result.ok ? (result.warning ? "warning" : "success") : "error", result.message);
}

/** Runs a delete that redirects afterwards; a failure becomes a popup instead of an error page. */
export async function deleteThen(what: string, back: string, fn: () => Promise<string | null>) {
  let done: string | null;
  try {
    done = await fn();
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof AccessError) {
      await flash("error", err.message);
      return;
    }
    console.error(`[action:delete ${what}]`, err);
    await flash("error", `Delete failed: the ${what} could not be removed. Please try again.`);
    return;
  }
  await flash(done ? "success" : "warning", done ? `${what[0].toUpperCase()}${what.slice(1)} “${done}” deleted.` : `That ${what} was already gone.`);
  revalidatePath("/", "layout");
  redirect(back);
}
