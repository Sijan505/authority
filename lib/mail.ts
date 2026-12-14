import "server-only";
import nodemailer from "nodemailer";
import { siteUrl } from "@/lib/site-url";

// Email sent from the Authority Gmail account (GMAIL_USER), through Gmail's SMTP server.
// GMAIL_APP_PASSWORD is a 16-letter Google "app password", not the account's sign-in password:
// Google refuses the normal password over SMTP.

export function mailConfigured() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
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
  const subject = "Welcome to Authority";

  const text = `Dear ${first},

It's a pleasure to have you with us.

You've just joined a community built on good taste: a place for curious minds, meaningful connections and experiences worth showing up for.

We're delighted to welcome you into our circle.

Your private sign-in for the Authority app:

  Username: ${l.username}
  Code:     ${l.code}

Open the app: ${url}

Please keep your code to yourself; our team will never ask for it. If you lose it, simply reply to this email and we'll issue a new one.

With warm regards,
The Authority Team

AUTHORITY · By the tastemaker, for the tastemaker.
${site.replace(/^https?:\/\//, "")}`;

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
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Your Authority membership is ready. Here is how to sign in.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#2b1712;padding:28px 10px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${paper}">
  <tr><td style="padding:40px 44px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-family:${serif};font-size:26px;letter-spacing:.28em;color:${ink}">AUTHORITY</td>
      <td align="right" style="${label};line-height:1.7">Private membership<br>Nepal</td>
    </tr></table>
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
    <p style="${p}">It&rsquo;s a pleasure to have you with us.</p>
    <p style="${p}">You&rsquo;ve just joined a community built on good taste &mdash; a place for curious minds, meaningful connections and experiences worth showing up for.</p>
    <p style="${p}">We&rsquo;re delighted to welcome you into our circle.</p>
  </td></tr>
  <tr><td style="padding:6px 44px 0">
    <div style="border-top:1px solid ${line};font-size:0;line-height:0">&nbsp;</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 4px"><tr>
      <td width="46%" valign="top" style="padding-right:16px;border-right:1px solid ${line}">
        <div style="${label}">Username</div>
        <div style="margin-top:8px;font-family:${serif};font-size:20px;color:${ink}">${esc(l.username)}</div>
      </td>
      <td valign="top" style="padding-left:28px">
        <div style="${label}">Your code</div>
        <div style="margin-top:8px;font-family:'Courier New',Courier,monospace;font-size:20px;letter-spacing:.12em;font-weight:bold;color:${ink}">${esc(l.code)}</div>
      </td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:26px 44px 0">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${ink}">
      <a href="${esc(url)}" style="display:inline-block;padding:17px 40px;font-family:${sans};font-size:12px;letter-spacing:.26em;text-transform:uppercase;color:#f4ece0;text-decoration:none">Open the app</a>
    </td></tr></table>
    <p style="margin:18px 0 0;font-family:${serif};font-size:15px;line-height:1.55;color:${mute}">Please keep your code to yourself; our team will never ask for it. If you lose it, simply reply to this email and we&rsquo;ll issue a new one.</p>
  </td></tr>
  <tr><td style="padding:34px 44px 38px">
    <div style="border-top:1px solid ${line};font-size:0;line-height:0">&nbsp;</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px"><tr>
      <td style="font-family:${serif};font-size:17px;letter-spacing:.28em;color:${ink}">AUTHORITY</td>
      <td align="center" style="font-family:${serif};font-size:15px;font-style:italic;color:${ink}">By the tastemaker, for the tastemaker.</td>
      <td width="52" align="right" style="border-left:1px solid ${line};font-family:${serif};font-size:30px;line-height:1;color:${ink}">&Lambda;</td>
    </tr></table>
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
    console.error("[mail] GMAIL_USER / GMAIL_APP_PASSWORD not set; welcome email not sent");
    return false;
  }
  try {
    const { subject, text, html } = welcomeEmail(login);
    await getTransport().sendMail({ from: { name: "Authority", address: process.env.GMAIL_USER! }, to, subject, text, html });
    return true;
  } catch (err) {
    console.error("[mail] welcome email failed", err);
    return false;
  }
}
