/**
 * "A new member joined" notifications: every word members and admins see, and the settings that
 * shape how they're sent, in one place (lib/join-notice.ts sends them). Change them here.
 *
 * Privacy: the message never names the new member or gives their phone, email or city.
 */
export const joinNotice = {
  /** The phone notification. One join, or several within the grouping window. */
  title: (count: number) => (count === 1 ? "New member joined AUTHORITY" : `${count} new members joined AUTHORITY`),
  body: (count: number) => (count === 1 ? "A new member has joined." : "New members have joined."),
  /** Where tapping it goes: the Members section of the app. */
  link: "/app/members",
  /** One tag, so a newer notice replaces an older one still on the phone instead of piling up. */
  tag: "members.joined",
  /** The admin's test, sent only to their own devices. */
  testBody: "Test: this is how members see it when someone joins.",

  /** Joins within this many minutes of the last notification are grouped into one message. */
  groupMinutes: 10,
  /** Each device is tried once, then again up to this many times if the push service fails. */
  retries: 3,
  /** Devices sent to at the same time, so a big send never floods the push services. */
  sendBatchSize: 50,

  account: {
    label: "Notify me when new members join",
    hint: "A notification when someone becomes a member. It never names them.",
    saved: (on: boolean) => (on ? "You'll be told when new members join." : "You won't be told when new members join."),
  },

  admin: {
    nav: "Notifications",
    heading: "Notifications",
    intro:
      "Every “new member joined” notification sent to members' phones. Joins within 10 minutes share one message. Times are Nepal time. Failures are shown only here, never to members.",
    test: "Send test notification",
    testing: "Sending…",
    testHint: "Sends the notification to your own devices only, so you can see how it looks. Nobody else gets it.",
    testSent: (devices: number) => (devices === 1 ? "Test notification sent to your device." : `Test notification sent to your ${devices} devices.`),
    testPartial: (reached: number, failed: number) => `Test notification reached ${reached} device${reached === 1 ? "" : "s"}; ${failed} could not be reached.`,
    testNoDevices: "None of your devices has notifications on. Open the app, go to Account and turn on notifications, then try again.",
    testNotConfigured: "Push notifications are not set up on this server (the Web Push keys are missing).",
    waiting: (n: number) => `${n} new member${n === 1 ? "" : "s"} waiting to be announced (sent within 10 minutes).`,
    empty: "No notifications sent yet.",
    cols: { time: "Time (Nepal)", kind: "Notification", members: "Members shown", recipients: "People", devices: "Devices reached", failures: "Failures" },
  },
} as const;
