import { describe, expect, it } from "vitest";
import { USERNAME_RE, generateCode, hashCode, normalizeUsername, verifyCode } from "@/lib/access-code";

describe("member app codes", () => {
  it("generates readable codes without look-alike characters", () => {
    for (let i = 0; i < 50; i++) expect(generateCode()).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    expect(generateCode()).not.toBe(generateCode());
  });

  it("stores a salted hash, never the code", async () => {
    const stored = await hashCode("K7QM-4TXP");
    expect(stored).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(stored).not.toContain("K7QM");
    expect(await hashCode("K7QM-4TXP")).not.toBe(stored);
  });

  it("accepts the code however it is typed, and nothing else", async () => {
    const stored = await hashCode("K7QM-4TXP");
    expect(await verifyCode("K7QM-4TXP", stored)).toBe(true);
    expect(await verifyCode("k7qm 4txp", stored)).toBe(true);
    expect(await verifyCode("K7QM4TXP", stored)).toBe(true);
    expect(await verifyCode("K7QM-4TXQ", stored)).toBe(false);
    expect(await verifyCode("", stored)).toBe(false);
  });

  it("refuses everything for members without a code", async () => {
    expect(await verifyCode("K7QM-4TXP", null)).toBe(false);
    expect(await verifyCode("K7QM-4TXP", "garbage")).toBe(false);
  });

  it("normalises and checks usernames", () => {
    expect(normalizeUsername("  Sita.Rai ")).toBe("sita.rai");
    for (const ok of ["sita.rai", "ram_99", "a-b", "abc"]) expect(USERNAME_RE.test(ok)).toBe(true);
    for (const bad of ["ab", ".sita", "sita.", "sita rai", "Sita", "a".repeat(31), "sita@x"]) expect(USERNAME_RE.test(bad)).toBe(false);
  });
});
