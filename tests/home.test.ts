import { describe, expect, it } from "vitest";
import { placeSections } from "@/config/places";
import { copy } from "@/content/copy";

// Acceptance 1: the home page (app/app/page.tsx) renders copy.app.tiles in array order.
describe("home page sections", () => {
  it("are Gaas, Baas, Kapas, The Invitation, The Good Life, in that order", () => {
    expect(copy.app.tiles.map((t) => t.title)).toEqual(["Gaas", "Baas", "Kapas", "The Invitation", "The Good Life"]);
  });

  it("each has a name and a one-line description", () => {
    for (const t of copy.app.tiles) {
      expect(t.title.length).toBeGreaterThan(0);
      expect(t.body.length).toBeGreaterThan(0);
      expect(t.body).not.toContain("\n");
    }
  });

  it("Gaas, Baas and Kapas open their place lists", () => {
    expect(copy.app.tiles.slice(0, 3).map((t) => t.section)).toEqual(["gaas", "baas", "kapas"]);
    expect(placeSections.map((s) => s.key)).toEqual(["gaas", "baas", "kapas"]);
  });
});
