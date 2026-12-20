import "server-only";
import nodemailer from "nodemailer";

// The event email: "Your ticket for …", sent from the Authority Gmail account (GMAIL_USER), like
// the welcome email in lib/mail.ts. Never throws: a failed email never stops the announcement.

let transport: nodemailer.Transporter | null = null;
function getTransport() {
  transport ??= nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "") },
  });
  return transport;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type EventEmail = { name: string; kind: string; title: string; when: string; place: string; ticketUrl: string };

export function eventTicketEmail(e: EventEmail) {
  const subject = `Your ticket: ${e.title}`;
  const text = [
    `Hello ${e.name},`,
    "",
    `You're invited to ${e.title} (${e.kind.toLowerCase()}).`,
    `${e.when}${e.place ? ` · ${e.place}` : ""}`,
    "",
    `Your ticket: ${e.ticketUrl}`,
    "Show its QR code at the door. It works once, and only for you.",
    "",
    "Authority",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f3ecd8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#2e1209">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3ecd8;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:22px;overflow:hidden;border:1px solid #e6dcc6">
<tr><td style="background:#2e1209;background:linear-gradient(135deg,#2e1209,#5a2412 55%,#9a4a1f);padding:22px 24px;color:#ffffff">
<div style="font-family:Georgia,serif;letter-spacing:.24em;font-size:13px;color:#e2bf7a">AUTHORITY</div>
<div style="display:inline-block;margin-top:14px;background:#fcfbf0;color:#2e1209;font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;padding:4px 9px;border-radius:99px">${esc(e.kind)}</div>
<div style="font-family:Georgia,serif;font-size:24px;line-height:1.2;margin-top:10px">${esc(e.title)}</div>
<div style="font-size:13px;color:#ead9bd;margin-top:6px">${esc(e.when)}${e.place ? ` · ${esc(e.place)}` : ""}</div>
</td></tr>
<tr><td style="padding:22px 24px">
<p style="margin:0 0 12px;font-size:15px">Hello ${esc(e.name)},</p>
<p style="margin:0 0 18px;font-size:15px;line-height:1.5">You're invited. Your personal ticket is ready in the app: show its QR code at the door. It works once, and only for you.</p>
<a href="${esc(e.ticketUrl)}" style="display:inline-block;background:#2e1209;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:14px">Open my ticket</a>
<p style="margin:18px 0 0;font-size:12px;color:#7a6a5e">Or open: ${esc(e.ticketUrl)}</p>
</td></tr></table>
<p style="font-size:11px;color:#7a6a5e;margin-top:14px">Authority · You get this because you're a member.</p>
</td></tr></table></body></html>`;
  return { subject, text, html };
}

/** Sends one member their event ticket email. True if it went. */
export async function sendEventTicketEmail(to: string, e: EventEmail) {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.error("[mail] GMAIL_USER / GMAIL_APP_PASSWORD not set; event email not sent");
    return false;
  }
  try {
    const { subject, text, html } = eventTicketEmail(e);
    await getTransport().sendMail({ from: { name: "Authority", address: process.env.GMAIL_USER }, to, subject, text, html });
    return true;
  } catch (err) {
    console.error("[mail] event email", err);
    return false;
  }
}
