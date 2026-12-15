import { beforeEach, describe, expect, it } from "vitest";
import { MAX_TOASTS, toast, toastStore } from "@/lib/admin-toast";

describe("admin popups", () => {
  let unmount: () => void;
  beforeEach(() => {
    unmount?.();
    unmount = toastStore.mount();
  });

  it("shows nothing when no toaster is mounted (member pages)", () => {
    unmount();
    toast.success("Saved");
    expect(toastStore.get()).toHaveLength(0);
    unmount = toastStore.mount();
  });

  it("keeps at most three, dropping the oldest", () => {
    for (const n of [1, 2, 3, 4]) toast.success(`Update ${n}`);
    const shown = toastStore.get();
    expect(MAX_TOASTS).toBe(3);
    expect(shown.map((t) => t.message)).toEqual(["Update 2", "Update 3", "Update 4"]);
  });

  it("maps a server result to the right kind, once per result", () => {
    const ok = { ok: true, message: "Article published." };
    toast.fromResult(ok);
    toast.fromResult(ok);
    toast.fromResult({ ok: true, warning: true, message: "Saved as a draft." });
    toast.fromResult({ message: "Save failed: the photo is larger than 5 MB." });
    toast.fromResult({});
    expect(toastStore.get().map((t) => t.kind)).toEqual(["success", "warning", "error"]);
  });

  it("closes a popup on request", () => {
    toast.error("No connection. Your change was not saved.");
    const [first] = toastStore.get();
    toast.dismiss(first.id);
    expect(toastStore.get()).toHaveLength(0);
  });
});
