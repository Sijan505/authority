// Words for the Account screen and its menu (app/app/account/page.tsx, components/AccountMenu.tsx).
// Kept apart from content/copy.ts; the older Account strings there are still used too.

export const accountText = {
  memberNo: (n: number | null, pro: boolean) => [n ? `Member no. ${String(n).padStart(3, "0")}` : null, pro ? "Pro" : null].filter(Boolean).join(" · "),
  profile: {
    picks: "picks",
    collabs: "collabs",
    since: "Member since",
    edit: "Edit profile",
    share: "Share",
    copied: "Link copied",
    view: "View my profile",
  },
  sections: { details: "Your details", card: "Your card", preferences: "Preferences" },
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
  chatBg: {
    heading: "Chat background",
    note: "For messages and the members' group, on this device",
    plain: "Plain",
    logo: "Logo",
    wine: "Wine",
    slate: "Slate",
  },
} as const;
