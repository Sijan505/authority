import { describe, expect, it } from "vitest";
import { sinceWhere, userSince } from "@/lib/visibility";

const created = new Date("2026-11-01T00:00:00Z");
const joined = new Date("2026-12-10T06:15:00Z");

describe("userSince", () => {
  it("is the member's joinedAt", () => {
    expect(userSince({ role: "MEMBER", status: "ACTIVE", joinedAt: joined, createdAt: created })).toEqual(joined);
  });
  it("falls back to the account's creation date, never to everything", () => {
    expect(userSince({ role: "MEMBER", status: "ACTIVE", joinedAt: null, createdAt: created })).toEqual(created);
  });
  it("lets admins see everything", () => {
    expect(userSince({ role: "ADMIN", status: "ACTIVE", joinedAt: null, createdAt: created })).toBeNull();
  });
  it("does not lift the limit for a suspended admin", () => {
    expect(userSince({ role: "ADMIN", status: "SUSPENDED", joinedAt: null, createdAt: created })).toEqual(created);
  });
});

describe("sinceWhere", () => {
  it("keeps messages created at or after the moment", () => {
    expect(sinceWhere(joined)).toEqual({ createdAt: { gte: joined } });
  });
  it("adds no filter for admins", () => {
    expect(sinceWhere(null)).toEqual({});
  });
});
