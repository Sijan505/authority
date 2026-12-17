// Words for the Account screen's register layout (app/app/account/page.tsx).
// Kept apart from content/copy.ts; the older Account strings there are still used too.

export const accountText = {
  register: (n: number | null) => (n ? `Members’ Register · No. ${String(n).padStart(3, "0")}` : "Members’ Register"),
  eyebrow: (city: string | null, staff: boolean) => [staff ? "Admin profile" : "Member profile", city].filter(Boolean).join(" · "),
  sub: (field: string | null, city: string | null) => (field && city ? `${field} in ${city}.` : field ? `${field}.` : city ? `Based in ${city}.` : null),
  ledger: { picks: "Picks", collabs: "Collabs", since: "Member since" },
  actions: { edit: "Edit", collab: "Open to collab", card: "My card", share: "Share", copied: "Link copied", shareTitle: (name: string) => `${name} on Authority` },
  cert: {
    kicker: (pro: boolean, staff: boolean) => (staff && !pro ? "Account · Admin" : pro ? "Membership · Pro" : "Membership"),
    daysLeft: (d: number) => `${d} day${d === 1 ? "" : "s"} remaining of your membership`,
    admin: "Admin account, no membership to renew",
    none: "Not a member yet",
    stamp: (n: number | null) => ["PRO", "MEMBER", n ? `No. ${String(n).padStart(3, "0")}` : null].filter(Boolean) as string[],
  },
  sections: { details: "Your details", about: "About you", card: "Your card", activity: "Activity", settings: "Settings", support: "Support" },
  emailNote: "Only you can see this",
  aboutMax: "300 max",
  aboutEmpty: "Nothing here yet. Add a few lines so other members know what you do.",
  editAbout: "Edit",
  changeCity: "Change",
  activity: {
    exchangeNote: "Collaborate with other members",
    places: "Your places",
    placesNote: "Places you've added to Taste",
    alerts: "Notifications",
    alertsNote: "Messages, requests and member alerts",
  },
  collab: { kicker: "Open to collab", line: "Share a place or a project" },
  addPlace: { kicker: "Taste", line: "Share a place you love" },
  phone: "Phone notifications",
  logOut: "Log out",
  footer: "AUTHORITY · Members’ Register",
} as const;
