// Words for the Account screen and its menu (app/app/account/page.tsx, components/AccountMenu.tsx).
// Kept apart from content/copy.ts; the older Account strings there are still used too.

export const accountText = {
  memberNo: (n: number | null, pro: boolean) => [n ? `Member no. ${String(n).padStart(3, "0")}` : null, pro ? "Pro" : null].filter(Boolean).join(" · "),
  complete: {
    title: (pct: number) => `Profile ${pct}% complete`,
    next: { photo: "Add a photo", city: "Add your city", bio: "Write a few lines about you" },
    reach: (step: string) => `${step} to reach 100%`,
    finish: "Finish ›",
  },
  plan: {
    kicker: (pro: boolean, staff: boolean) => (staff && !pro ? "Account · Admin" : pro ? "Membership · Pro" : "Membership"),
    daysLeft: (d: number) => `${d} day${d === 1 ? "" : "s"} left`,
    admin: "Admin account",
    none: "Not a member yet",
  },
  quick: { collab: "Collab", addPlace: "Add place", card: "My card", picks: "My picks", alerts: "Alerts" },
  sections: { details: "Your details", card: "Your card", preferences: "Preferences" },
  aboutNote: "Shown to other members",
  phone: "Phone notifications",
  phoneNote: "On this device",
  logOut: "Log out",
  footer: "AUTHORITY · Members only",
  menu: {
    open: "Open menu",
    close: "Close menu",
    label: "Account menu",
    account: "Account",
    activity: "Activity",
    help: "Help",
    profile: "My profile",
    card: "My membership card",
    payments: "Membership and payments",
    picks: "My picks",
    settings: "Settings and privacy",
    unread: (n: number) => `${n} unread`,
  },
} as const;
