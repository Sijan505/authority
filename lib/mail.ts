import "server-only";
import nodemailer from "nodemailer";
import { siteUrl } from "@/lib/site-url";

// Members' email goes out from Authority's own domain through Resend (RESEND_API_KEY, from
// hello@RESEND_EMAIL_DOMAIN), signed for that domain so inboxes trust it instead of filing it as
// spam; replies go to the Authority Gmail inbox. If Resend isn't set up or refuses a message, it
// goes from the Gmail account (GMAIL_USER) through Gmail's SMTP server instead.
// GMAIL_APP_PASSWORD is a 16-letter Google "app password", not the account's sign-in password:
// Google refuses the normal password over SMTP.

const gmailConfigured = () => Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
const resendConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.RESEND_EMAIL_DOMAIN);

export function mailConfigured() {
  return resendConfigured() || gmailConfigured();
}

type Letter = { to: string; subject: string; text: string; html?: string };

/** Sends through Resend from Authority's domain. False if it isn't set up or the message was refused. */
async function sendWithResend(m: Letter) {
  if (!resendConfigured()) return false;
  const domain = process.env.RESEND_EMAIL_DOMAIN!.replace(/^@/, "");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: `Authority <hello@${domain}>`,
        to: [m.to],
        subject: m.subject,
        text: m.text,
        ...(m.html ? { html: m.html } : {}),
        // The domain has no inbox of its own, so replies go to the team's Gmail.
        ...(process.env.GMAIL_USER ? { reply_to: process.env.GMAIL_USER } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return true;
    console.error("[mail] Resend refused", res.status, (await res.text()).slice(0, 300));
  } catch (err) {
    console.error("[mail] Resend failed", err);
  }
  return false;
}

/** Resend first, then Gmail. False (and logged) if neither could send it. */
async function deliver(m: Letter) {
  if (await sendWithResend(m)) return true;
  if (!gmailConfigured()) return false;
  await getTransport().sendMail({ from: { name: "Authority", address: process.env.GMAIL_USER! }, to: m.to, subject: m.subject, text: m.text, ...(m.html ? { html: m.html } : {}) });
  return true;
}

let transport: nodemailer.Transporter | null = null;
function getTransport() {
  transport ??= nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "") },
  });
  return transport;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The welcome letter a new member gets with their username and code. */
export function welcomeEmail(l: { name: string; username: string; code: string }) {
  const first = l.name.trim().split(/\s+/)[0] || "there";
  const site = siteUrl();
  const url = `${site}/app`;
  const hero = `${site}/email/welcome-hero.jpg`;
  const signature = `${site}/email/founder-signature.png`;
  const logo = `${site}/email/authority-logo.png`;
  const mark = `${site}/email/authority-mark.png`;
  const subject = "Welcome to Authority";

  const text = `Dear ${first},

It is our pleasure to welcome you to Authority.

Your access:

App: ${url}
Username: ${l.username}
Sign-in code: ${l.code}

Your login code was generated privately for you. It is known only to you, and we are unable to view or retrieve it. Please keep it somewhere safe and do not share it.

Within, you will find the members, Exchange, and the concierge, at your disposal.

Should you need anything, simply reply to this email.

We look forward to having you with us.

Warm regards,

Satish Acharya
Founder, Authority`;

  // Inline styles and tables only: email apps ignore most CSS. Georgia stands in where web fonts can't load.
  const serif = "'Cormorant Garamond',Georgia,'Times New Roman',serif";
  const sans = "'Helvetica Neue',Helvetica,Arial,sans-serif";
  const ink = "#2a1f19";
  const mute = "#6e5a4a";
  const paper = "#ece2d3";
  const line = "#b9ab97";
  const label = `font-family:${sans};font-size:10px;letter-spacing:.22em;text-transform:uppercase;color:${mute}`;
  const p = `margin:0 0 18px;font-family:${serif};font-size:18px;line-height:1.55;color:${ink}`;

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${subject}</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:#2b1712">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">It is our pleasure to welcome you to Authority.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#2b1712;padding:28px 10px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${paper}">
  <tr><td style="padding:40px 44px 0">
    <a href="${esc(site)}" style="display:block;text-align:center;text-decoration:none">
      <img src="${esc(mark)}" width="230" alt="AUTHORITY" style="display:inline-block;width:230px;max-width:60%;height:auto;border:0;font-family:${serif};font-size:26px;letter-spacing:.28em;color:${ink}">
    </a>
    <div style="margin-top:14px;text-align:center;${label}">Private membership &middot; Nepal</div>
    <div style="border-top:1px solid ${line};margin-top:22px;font-size:0;line-height:0">&nbsp;</div>
  </td></tr>
  <tr><td style="padding:22px 44px 0">
    <img src="${esc(hero)}" width="512" alt="A candlelit table set for dinner" style="display:block;width:100%;max-width:512px;height:auto;border:0">
  </td></tr>
  <tr><td style="padding:40px 44px 8px">
    <div style="font-family:${serif};font-size:52px;line-height:1.02;color:${ink};letter-spacing:-.01em">Welcome to<br><i>Authority.</i></div>
  </td></tr>
  <tr><td style="padding:24px 44px 4px">
    <p style="${p}">Dear ${esc(first)},</p>
    <p style="${p}">It is our pleasure to welcome you to Authority.</p>
    <p style="margin:6px 0 0;${label}">Your access</p>
  </td></tr>
  <tr><td style="padding:6px 44px 0">
    <div style="border-top:1px solid ${line};font-size:0;line-height:0">&nbsp;</div>
    <div style="margin-top:18px;${label}">App</div>
    <div style="margin-top:8px;font-family:${serif};font-size:18px"><a href="${esc(url)}" style="color:${ink};text-decoration:underline">${esc(url.replace(/^https?:\/\//, ""))}</a></div>
    <div style="border-top:1px solid ${line};margin-top:18px;font-size:0;line-height:0">&nbsp;</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 4px"><tr>
      <td width="46%" valign="top" style="padding-right:16px;border-right:1px solid ${line}">
        <div style="${label}">Username</div>
        <div style="margin-top:8px;font-family:${serif};font-size:20px;color:${ink}">${esc(l.username)}</div>
      </td>
      <td valign="top" style="padding-left:28px">
        <div style="${label}">Sign-in code</div>
        <div style="margin-top:8px;font-family:'Courier New',Courier,monospace;font-size:20px;letter-spacing:.12em;font-weight:bold;color:${ink}">${esc(l.code)}</div>
      </td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:26px 44px 0">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${ink}">
      <a href="${esc(url)}" style="display:inline-block;padding:17px 40px;font-family:${sans};font-size:12px;letter-spacing:.26em;text-transform:uppercase;color:#f4ece0;text-decoration:none">Open the app</a>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:30px 44px 0">
    <p style="${p}">Your login code was generated privately for you. It is known only to you, and we are unable to view or retrieve it. Please keep it somewhere safe and do not share it.</p>
    <p style="${p}">Within, you will find the members, Exchange, and the concierge, at your disposal.</p>
    <p style="${p}">Should you need anything, simply reply to this email.</p>
    <p style="${p}">We look forward to having you with us.</p>
    <p style="margin:26px 0 0;font-family:${serif};font-size:18px;line-height:1.5;color:${ink}">Warm regards,</p>
    <img src="${esc(signature)}" width="190" alt="Satish Acharya's signature" style="display:block;width:190px;max-width:60%;height:auto;border:0;margin:10px 0 0 -6px">
    <p style="margin:6px 0 0;font-family:${serif};font-size:20px;line-height:1.35;color:${ink}">Satish Acharya<br><i style="font-size:16px;color:${mute}">Founder, Authority</i></p>
  </td></tr>
  <tr><td style="padding:34px 44px 38px">
    <div style="border-top:1px solid ${line};font-size:0;line-height:0">&nbsp;</div>
    <a href="${esc(site)}" style="display:block;margin-top:26px;text-align:center;text-decoration:none">
      <img src="${esc(logo)}" width="260" alt="AUTHORITY · By the tastemaker, for the tastemaker." style="display:inline-block;width:260px;max-width:70%;height:auto;border:0">
    </a>
  </td></tr>
</table>
<p style="margin:16px 0 0;font-family:${sans};font-size:11px;color:#a8968a">You received this because you were made a member of Authority. &middot; <a href="${esc(site)}" style="color:#c8a97a">${esc(site.replace(/^https?:\/\//, ""))}</a></p>
</td></tr></table>
</body></html>`;

  return { subject, text, html };
}

/** Sends the welcome letter. Returns false (and logs why) instead of throwing. */
export async function sendWelcomeEmail(to: string, login: { name: string; username: string; code: string }) {
  if (!mailConfigured()) {
    console.error("[mail] neither Resend nor Gmail is set up; welcome email not sent");
    return false;
  }
  try {
    const { subject, text, html } = welcomeEmail(login);
    return await deliver({ to, subject, text, html });
  } catch (err) {
    console.error("[mail] welcome email failed", err);
    return false;
  }
}

/** A plain note to the Authority inbox (GMAIL_USER), e.g. a member's problem report. Never throws. */
export async function sendTeamEmail(subject: string, text: string, replyTo?: string) {
  if (!gmailConfigured()) return false;
  try {
    await getTransport().sendMail({ from: { name: "Authority app", address: process.env.GMAIL_USER! }, to: process.env.GMAIL_USER, subject, text, ...(replyTo ? { replyTo } : {}) });
    return true;
  } catch (err) {
    console.error("[mail] team email failed", err);
    return false;
  }
}
