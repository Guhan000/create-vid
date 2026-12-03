import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./server";

/** Signed-in Studio user, or null. Server components, actions and routes. */
export async function getStudioUser() {
  const auth = await getAuth();
  const result = await auth.api.getSession({ headers: await headers() });
  return result?.user ?? null;
}

/** Signed-in Studio user, or a redirect to the login popup (same as today: /?redirect=<path>). */
export async function requireStudioUser(nextPath = "/studio") {
  const user = await getStudioUser();
  if (!user) redirect(`/?redirect=${encodeURIComponent(nextPath)}`);
  return user;
}
