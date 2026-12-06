/**
 * The owner-only lab (R1a · A6). Who may open it: the emails in
 * STUDIO_LAB_EMAILS (comma separated, server env). Empty = nobody.
 */
export function isLabUser(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.STUDIO_LAB_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}
