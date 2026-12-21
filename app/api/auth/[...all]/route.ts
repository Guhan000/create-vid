import { isD1Backend } from "@/lib/db/backend";

// Better Auth's endpoints (magic link, Google callback, session, sign-out) when DB_BACKEND=d1.
// With Supabase, sign-in goes to Supabase Auth and this route doesn't exist.
async function handle(request: Request): Promise<Response> {
  if (!isD1Backend()) return new Response("Not found", { status: 404 });
  const { getAuth } = await import("@/lib/auth/better-auth");
  return getAuth().handler(request);
}

export const GET = handle;
export const POST = handle;
