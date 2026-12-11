import { requireAdmin } from "@/lib/access";
import { AssistantChat } from "./chat";

export const metadata = { title: "Assistant" };
// "sync" waits for OpenStreetMap, which can take a minute or more (as on Admin → Places).
export const maxDuration = 300;

/** Admin → Assistant: change places by typing commands. No AI and no outside service. */
export default async function AdminAssistant() {
  await requireAdmin();
  return (
    <>
      <h1 className="text-4xl font-medium text-brown">Assistant</h1>
      <p className="mt-2 max-w-3xl text-sm">
        Change the Gaas, Baas and Kapas places by typing a command: list, find, add, feature, remove, move, note, hide, unhide or sync. It does the same as the buttons on
        Places, and every change is logged. It understands a fixed set of commands (type &ldquo;help&rdquo;), so it never guesses: if it doesn&apos;t understand, it says so.
        Removing or hiding a place asks you to confirm first. If a developer changes a Gaas or Kapas list in the code, that city&apos;s picks are reset to the new list.
      </p>
      <AssistantChat />
    </>
  );
}
