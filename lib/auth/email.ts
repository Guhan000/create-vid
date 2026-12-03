/**
 * Login code email (Cloudflare Email Service binding). Plain and short:
 * transactional only, no images or tracking, HTML and text versions.
 */
export type OtpPurpose = "sign-in" | "email-verification" | "forget-password" | "change-email";

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function otpEmail(otp: string, purpose: OtpPurpose = "sign-in") {
  const subject = purpose === "change-email" ? `${otp} is your CreatVid email change code` : `${otp} is your CreatVid code`;
  const text = [
    `Your CreatVid code: ${otp}`,
    "",
    "It expires in 10 minutes.",
    "If you didn't ask for it, you can ignore this email.",
  ].join("\n");
  const code = escapeHtml(otp);
  const html = `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#070707;font-family:Helvetica,Arial,sans-serif;color:#F4F1EA">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="420" cellpadding="0" cellspacing="0" style="max-width:420px;width:100%">
<tr><td style="font-weight:800;font-size:18px;letter-spacing:.04em;padding-bottom:28px">CREATVID</td></tr>
<tr><td style="font-size:15px;color:#A8A39A;padding-bottom:12px">Your code</td></tr>
<tr><td style="font-family:'Courier New',monospace;font-size:36px;font-weight:700;letter-spacing:.3em;color:#E9B949;padding-bottom:24px">${code}</td></tr>
<tr><td style="font-size:14px;line-height:1.6;color:#A8A39A">It expires in 10 minutes. If you didn't ask for it, you can ignore this email.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}

export type SendOtp = (args: { email: string; otp: string; type: OtpPurpose }) => Promise<void>;

/**
 * Sends through the EMAIL binding. Without one (local `next dev` with no
 * remote email), development prints the code to the server console; any
 * other environment fails loudly rather than silently dropping logins.
 */
export function createOtpSender(binding: SendEmail | undefined, from: string | undefined): SendOtp {
  return async ({ email, otp, type }) => {
    if (binding && from) {
      const msg = otpEmail(otp, type);
      await binding.send({ to: email, from: { email: from, name: "CreatVid" }, ...msg });
      return;
    }
    if (process.env.NODE_ENV === "development") {
      console.info(`[studio-auth] dev login code for ${email}: ${otp}`);
      return;
    }
    throw new Error("Login email is not configured (EMAIL binding / AUTH_EMAIL_FROM)");
  };
}
