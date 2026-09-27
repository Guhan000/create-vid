export function safeDodoUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" || !(url.hostname === "dodopayments.com" || url.hostname.endsWith(".dodopayments.com"))) {
    throw new Error("Unexpected Dodo redirect URL.");
  }
  return url.href;
}
