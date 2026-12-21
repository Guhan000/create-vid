// Email-only staging check before the cutover: sends the real sign-in email (same subject, text and
// HTML the app sends) through Cloudflare Email Service to one address you choose, from
// no-reply@creatvid.com. The link in it only opens the home page. Needs email sending enabled for
// creatvid.com (`npx wrangler email sending enable creatvid.com` + its DNS records).
//
//   node scripts/cf-migration/send-test-email.mjs --to you@example.com
//
// Then check: it arrives (inbox, not spam), sender shows "CreatVid <no-reply@creatvid.com>", the button
// works, and the message headers say SPF/DKIM/DMARC pass ("Show original" in Gmail).
import { spawnSync } from "node:child_process";
import { loadScriptModule } from "../load-script-module.mjs";

const i = process.argv.indexOf("--to");
const to = i > 0 ? process.argv[i + 1] : undefined;
if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Error("--to <your email address> is required");

const { magicLinkMessage } = await loadScriptModule("lib/auth/magic-link-email.ts");
const message = magicLinkMessage("https://creatvid.com/?email-test=1");
const args = [
  "wrangler", "email", "sending", "send",
  "--from", "no-reply@creatvid.com", "--from-name", "CreatVid",
  "--to", to,
  "--subject", `${message.subject} (test)`,
  "--text", message.text,
  "--html", message.html,
];
console.log(`Sending the sign-in email to ${to} …`);
const result = spawnSync("npx", args, { stdio: "inherit" });
process.exit(result.status ?? 1);
