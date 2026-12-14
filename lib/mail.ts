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
  const url = `${siteUrl()}/app`;
  const subject = "Welcome to Authority: your membership details";

  const text = `Dear ${first},

We are delighted to welcome you as a member of Authority.

Your membership has been confirmed. Here are your private sign-in details for the Authority app:

  Username: ${l.username}
  Code:     ${l.code}

Open the app: ${url}

Please keep your code private. It is yours alone, and our team will never ask you for it. If you lose it, simply reply to this email and we will issue a new one.

As a member you can connect with fellow members, join our events and dinners, and reach the Request Desk whenever you need us.

We look forward to seeing you soon.

With warm regards,
The Authority Team
authoritynepal.com`;

  const row = (label: string, value: string, big = false) =>
    `<tr><td style="padding:6px 0;color:#6e5a4a;font-size:13px;letter-spacing:.08em;text-transform:uppercase;width:110px">${label}</td>` +
    `<td style="padding:6px 0;font-family:'Courier New',monospace;color:#3b1a12;font-size:${big ? 22 : 17}px;letter-spacing:${big ? ".12em" : "0"};font-weight:bold">${esc(value)}</td></tr>`;

  const html = `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#fcfbf0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fcfbf0;padding:32px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffef8;border:1px solid #e6dcc0;font-family:Georgia,'Times New Roman',serif;color:#3b1a12">
  <tr><td style="padding:28px 36px 20px;border-bottom:3px solid #c8962a;text-align:center">
    <div style="font-size:28px;letter-spacing:.32em;color:#3b1a12">AUTHORITY</div>
    <div style="margin-top:6px;font-size:11px;letter-spacing:.3em;color:#8a5a14;text-transform:uppercase">Members only</div>
  </td></tr>
  <tr><td style="padding:32px 36px 8px;font-size:16px;line-height:1.65">
    <p style="margin:0 0 16px">Dear ${esc(first)},</p>
    <p style="margin:0 0 16px">We are delighted to welcome you as a member of <b>Authority</b>.</p>
    <p style="margin:0 0 20px">Your membership has been confirmed. Here are your private sign-in details for the Authority app:</p>
  </td></tr>
  <tr><td style="padding:0 36px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fcfbf0;border:1px solid #e6dcc0;padding:16px 20px">
      ${row("Username", l.username)}
      ${row("Code", l.code, true)}
    </table>
  </td></tr>
  <tr><td align="center" style="padding:28px 36px 8px">
    <a href="${esc(url)}" style="display:inline-block;background:#3b1a12;color:#fffef8;text-decoration:none;padding:13px 30px;font-size:14px;letter-spacing:.18em;text-transform:uppercase">Open the app</a>
  </td></tr>
  <tr><td style="padding:24px 36px 8px;font-size:15px;line-height:1.65">
    <p style="margin:0 0 16px">Please keep your code private. It is yours alone, and our team will never ask you for it. If you lose it, simply reply to this email and we will issue a new one.</p>
    <p style="margin:0 0 16px">As a member you can connect with fellow members, join our events and dinners, and reach the Request Desk whenever you need us.</p>
    <p style="margin:0 0 4px">We look forward to seeing you soon.</p>
    <p style="margin:20px 0 0">With warm regards,<br><b>The Authority Team</b></p>
  </td></tr>
  <tr><td style="padding:24px 36px 28px;font-size:12px;color:#6e5a4a;text-align:center;border-top:1px solid #e6dcc0">
    You received this email because you were made a member of Authority.<br>
    <a href="${esc(siteUrl())}" style="color:#8a5a14">authoritynepal.com</a>
  </td></tr>
</table>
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
