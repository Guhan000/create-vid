import { isStudioAuth } from "@/lib/auth/backend";

/** Better Auth endpoints (Studio login). 404 unless NEXT_PUBLIC_AUTH_BACKEND=studio. */
async function handle(request: Request): Promise<Response> {
  if (!isStudioAuth) return new Response("Not found", { status: 404 });
  const { getAuth } = await import("@/lib/auth/server");
  const auth = await getAuth();
  return auth.handler(request);
}

export const GET = handle;
export const POST = handle;
