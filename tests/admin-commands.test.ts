import { describe, expect, it } from "vitest";
import { type Command, findCategory, parseCommand, parseWhere } from "@/lib/admin-commands";
import { sectionByKey } from "@/config/places";

const cmd = (text: string): Command => {
  const p = parseCommand(text);
  if (!p.ok) throw new Error(`expected a command for "${text}", got: ${p.error}`);
  return p.command;
};
const err = (text: string) => {
  const p = parseCommand(text);
  if (p.ok) throw new Error(`expected an error for "${text}"`);
  return p.error;
};

describe("where", () => {
  it("reads the section and city in any order, with fillers", () => {
    for (const t of ["gaas chitwan", "Chitwan Gaas", "gaas in Chitwan", "the gaas list of chitwan"]) {
      const w = parseWhere(t);
      expect("error" in w ? w.error : `${w.section.key}|${w.city}`).toBe("gaas|Chitwan");
    }
  });
  it("says what is missing or unknown", () => {
    expect(parseWhere("chitwan")).toEqual({ error: expect.stringContaining("Which section?") });
    expect(parseWhere("gaas")).toEqual({ error: expect.stringContaining("Which city?") });
    expect(parseWhere("gaas butwal")).toEqual({ error: expect.stringContaining('"butwal"') });
  });
});

describe("commands", () => {
  it("lists, finds, syncs and shows help", () => {
    expect(cmd("help")).toEqual({ kind: "help" });
    expect(cmd("list gaas chitwan")).toMatchObject({ kind: "list", where: { city: "Chitwan" } });
    expect(cmd("find Everest Momo")).toEqual({ kind: "find", name: "Everest Momo" });
    expect(cmd("sync kapas pokhara")).toMatchObject({ kind: "sync", where: { city: "Pokhara", section: { key: "kapas" } } });
  });

  it("adds a place with its category and optional details", () => {
    expect(cmd("add Cafe X to gaas kathmandu as restaurant at Jhamsikhel, Lalitpur phone +977 980-0000000 note Great flat white")).toMatchObject({
      kind: "add",
      name: "Cafe X",
      where: { city: "Kathmandu" },
      category: "restaurant",
      area: "Jhamsikhel, Lalitpur",
      phone: "+977 980-0000000",
      note: "Great flat white",
    });
    expect(cmd("add Trisara to gaas pokhara as fine dining")).toMatchObject({ category: "fine-dining", area: "", phone: "", note: "" });
    expect(err("add Cafe X to gaas kathmandu")).toContain("restaurant, fine-dining");
    expect(err("add Cafe X to gaas kathmandu as hotel")).toContain('"hotel" isn\'t a Gaas category');
  });

  it("needs confirm before removing or hiding", () => {
    expect(cmd("remove Everest Momo from gaas chitwan")).toMatchObject({ kind: "remove", name: "Everest Momo", confirmed: false });
    expect(cmd("remove Everest Momo from gaas chitwan confirm")).toMatchObject({ kind: "remove", confirmed: true });
    expect(cmd("hide Everest Momo")).toEqual({ kind: "hide", name: "Everest Momo", confirmed: false });
    expect(cmd("hide Everest Momo confirm")).toEqual({ kind: "hide", name: "Everest Momo", confirmed: true });
    expect(err("remove Everest Momo")).toContain("from gaas chitwan");
  });

  it("moves, notes, features and unhides", () => {
    expect(cmd("move Chiya Point down in gaas chitwan")).toMatchObject({ kind: "move", name: "Chiya Point", direction: "down" });
    expect(cmd("note Chiya Point in gaas chitwan: Try the masala tea.")).toMatchObject({ kind: "note", note: "Try the masala tea." });
    expect(cmd("note Chiya Point in gaas chitwan:")).toMatchObject({ kind: "note", note: "" });
    expect(err("note Chiya Point great tea")).toContain("note Everest Momo in gaas chitwan:");
    expect(cmd("feature n123 in gaas chitwan")).toMatchObject({ kind: "feature", name: "n123" });
    expect(cmd("unhide Everest Momo")).toEqual({ kind: "unhide", name: "Everest Momo" });
  });

  it("explains anything it doesn't know", () => {
    expect(err("")).toContain("help");
    expect(err("delete everything")).toContain('I don\'t know "delete"');
  });
});

describe("categories", () => {
  it("match by key or label, ignoring case, accents and dashes", () => {
    const gaas = sectionByKey("gaas")!;
    expect(findCategory(gaas, "Réstaurant")?.key).toBe("restaurant");
    expect(findCategory(gaas, "Café")).toBeNull(); // no cafés in Gaas any more
    expect(findCategory(gaas, "fine dining")?.key).toBe("fine-dining");
    expect(findCategory(gaas, "FINE-DINING")?.key).toBe("fine-dining");
    expect(findCategory(gaas, "pub")).toBeNull();
  });
});
