import { describe, expect, it } from "vitest";
import { canRenew, daysLeft, displayStatus, expiryFrom, hasContactDetails, isLive, tierOf, underDailyLimit } from "@/lib/exchange-rules";

const DAY = 86_400_000;
const now = new Date("2026-12-16T06:00:00Z");
const inDays = (d: number) => new Date(now.getTime() + d * DAY);

describe("Exchange rules", () => {
  it("posts last 30 days from approval", () => {
    expect(expiryFrom(now).getTime() - now.getTime()).toBe(30 * DAY);
  });

  it("is live only when approved and not expired", () => {
    expect(isLive({ status: "APPROVED", expiresAt: inDays(1) }, now)).toBe(true);
    expect(isLive({ status: "APPROVED", expiresAt: inDays(-1) }, now)).toBe(false);
    expect(isLive({ status: "PENDING", expiresAt: null }, now)).toBe(false);
    expect(displayStatus({ status: "APPROVED", expiresAt: inDays(-1) }, now)).toBe("EXPIRED");
  });

  it("renews only in the last week (or once expired)", () => {
    expect(canRenew({ status: "APPROVED", expiresAt: inDays(20) }, now)).toBe(false);
    expect(canRenew({ status: "APPROVED", expiresAt: inDays(7) }, now)).toBe(true);
    expect(canRenew({ status: "APPROVED", expiresAt: inDays(-2) }, now)).toBe(true);
    expect(canRenew({ status: "REJECTED", expiresAt: null }, now)).toBe(false);
    expect(daysLeft(inDays(3), now)).toBe(3);
  });

  it("spots phone numbers and emails", () => {
    expect(hasContactDetails("Call 9801234567")).toBe(true);
    expect(hasContactDetails("+977 980-123-4567")).toBe(true);
    expect(hasContactDetails("write to chef@example.com")).toBe(true);
    expect(hasContactDetails("A 2026 pop-up for 40 guests in 3 cities")).toBe(false);
  });

  it("allows 10 interest requests a day", () => {
    expect(underDailyLimit(9)).toBe(true);
    expect(underDailyLimit(10)).toBe(false);
  });

  it("shows admins as the Authority team", () => {
    expect(tierOf({ role: "ADMIN" })).toBe("team");
    expect(tierOf({ role: "MEMBER" })).toBe("member");
  });
});
