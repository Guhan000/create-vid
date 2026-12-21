// The sign-in email for DB_BACKEND=d1, sent with Cloudflare Email Service (binding `EMAIL`).
// The sender domain must be onboarded to Email Sending (SPF/DKIM/DMARC) before it is used: Phase 9.

export interface EmailBinding {
  send(message: {
    to: string;
    from: { email: string; name: string };
    subject: string;
    html: string;
    text: string;
  }): Promise<unknown>;
}

const DEFAULT_FROM = "no-reply@creatvid.com";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot", "'": "#39" }[c]};`);
}

export function magicLinkMessage(url: string): { subject: string; html: string; text: string } {
  const href = escapeHtml(url);
  return {
    subject: "Your CreatVid sign-in link",
    text: [
      "Sign in to CreatVid",
      "",
      "Open this link to sign in. It works once and expires in 1 hour:",
      url,
      "",
      "If you didn't ask for this email, you can ignore it.",
    ].join("\n"),
    html: `<!doctype html><html><body style="margin:0;background:#06060A;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#F0F1F3">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" style="max-width:440px;background:#14141A;border:1px solid rgba(255,255,255,0.09);border-radius:12px"><tr><td style="padding:32px">
<h1 style="margin:0 0 12px;font-size:20px;font-weight:600">Sign in to CreatVid</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#B7BBC2">Open this link to sign in. It works once and expires in 1 hour.</p>
<a href="${href}" style="display:inline-block;background:#E5B83A;color:#17130A;text-decoration:none;font-weight:600;font-size:15px;padding:12px 20px;border-radius:8px">Sign in</a>
<p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#898E97">If you didn't ask for this email, you can ignore it.</p>
</td></tr></table></td></tr></table></body></html>`,
  };
}

/**
 * Sends the link. Without an `EMAIL` binding (local `next dev`), it prints the link to the
 * server console instead, outside production only. In production a missing binding is an error.
 */
export async function sendMagicLinkEmail(
  binding: EmailBinding | undefined,
  input: { email: string; url: string; from?: string },
): Promise<void> {
  const message = magicLinkMessage(input.url);
  // Outside production the link is also printed, so local sign-in works without a real email.
  if (process.env.NODE_ENV !== "production") console.info(`[dev] Magic link for ${input.email}: ${input.url}`);
  if (!binding) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("The EMAIL binding is missing, so the sign-in email can't be sent.");
    }
    return;
  }
  await binding.send({
    to: input.email,
    from: { email: input.from || DEFAULT_FROM, name: "CreatVid" },
    ...message,
  });
}
