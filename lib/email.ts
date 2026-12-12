import "server-only";

// Transactional email through Resend (installed from the Vercel Marketplace, which sets
// RESEND_API_KEY). The sender is EMAIL_FROM, e.g. "Authority <hello@authoritynepal.com>"; its
// domain must be verified in Resend.

const FROM = process.env.EMAIL_FROM ?? "Authority <hello@authoritynepal.com>";

export function emailConfigured() {
  return !!process.env.RESEND_API_KEY;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * One message in the house style: ivory paper, the brown-to-gold wordmark, a short note and
 * one gold button. Plain text goes along for mail apps that don't show HTML.
 */
export function brandedEmail({ heading, body, button, url, footnote }: { heading: string; body: string; button: string; url: string; footnote: string }) {
  const html = `<!doctype html><html><body style="margin:0;background:#fcfbf0;padding:40px 16px;font-family:Georgia,'Times New Roman',serif;color:#3b1a12">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fffef8;border:1px solid #e6dcc0">
<tr><td style="height:3px;background:linear-gradient(90deg,#3b1a12,#a06a18,#c8962a);background-color:#a06a18"></td></tr>
<tr><td style="padding:44px 40px 12px;text-align:center">
<div style="font-size:22px;letter-spacing:.42em;color:#8a5a14;padding-left:.42em">AUTHORITY</div>
<div style="margin:18px auto 0;width:48px;height:1px;background:#c8962a"></div>
</td></tr>
<tr><td style="padding:24px 40px 8px;text-align:center">
<h1 style="margin:0;font-weight:300;font-size:28px;line-height:1.2;color:#3b1a12">${esc(heading)}</h1>
<p style="margin:18px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#6e5a4a">${esc(body)}</p>
</td></tr>
<tr><td style="padding:28px 40px 8px;text-align:center">
<a href="${esc(url)}" style="display:inline-block;background:#3b1a12;color:#fcfbf0;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-size:14px;letter-spacing:.12em;text-transform:uppercase;padding:15px 30px">${esc(button)}</a>
</td></tr>
<tr><td style="padding:24px 40px 40px;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#6e5a4a">
${esc(footnote)}<br><span style="word-break:break-all;color:#8a5a14">${esc(url)}</span>
</td></tr>
</table>
<p style="margin:20px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:.2em;color:#a08c74">BY THE TASTEMAKER, FOR THE TASTEMAKER.</p>
</td></tr></table></body></html>`;
  const text = `${heading}\n\n${body}\n\n${button}: ${url}\n\n${footnote}`;
  return { html, text };
}

/** Sends one email. Returns false (and logs) instead of throwing, so a mail outage never breaks a form. */
export async function sendEmail(to: string, subject: string, content: { html: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.error("[email] RESEND_API_KEY is not set; not sending:", subject);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject, html: content.html, text: content.text }),
    });
    if (!res.ok) {
      console.error("[email] Resend refused:", res.status, (await res.text()).slice(0, 300));
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] send failed:", err);
    return false;
  }
}
