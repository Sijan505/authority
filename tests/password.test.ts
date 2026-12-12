import { describe, expect, it, vi } from "vitest";

// lib/password.ts imports the database for its token helpers; hashing doesn't need it.
vi.mock("@/lib/db", () => ({ db: {} }));

const { hashPassword, verifyPassword } = await import("@/lib/password");

describe("member passwords", () => {
  it("stores a salted scrypt hash, never the password", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(stored).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(stored).not.toContain("correct horse");
    // Same password, new salt: a different hash every time.
    expect(await hashPassword("correct horse battery")).not.toBe(stored);
  });

  it("accepts the right password and refuses a wrong one", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("correct horse batterY", stored)).toBe(false);
    expect(await verifyPassword("", stored)).toBe(false);
  });

  it("refuses everything for accounts without a password", async () => {
    expect(await verifyPassword("anything", null)).toBe(false);
    expect(await verifyPassword("anything", undefined)).toBe(false);
    expect(await verifyPassword("anything", "garbage")).toBe(false);
  });
});
