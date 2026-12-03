import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isStudioAuth } from "@/lib/auth/backend";
import { StudioSignOut } from "./StudioSignOut";

export const metadata: Metadata = { title: "Studio", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** M2 placeholder: proves Studio login end to end. R1 replaces it with the Studio home. */
export default async function StudioPage() {
  if (!isStudioAuth) notFound();
  const { requireStudioUser } = await import("@/lib/auth/session");
  const user = await requireStudioUser("/studio");
  return (
    <main className="grid min-h-dvh place-items-center bg-cv-bg-deep p-6 text-cv-text-primary">
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="text-body text-cv-text-secondary">{user.email}</p>
        <StudioSignOut />
      </div>
    </main>
  );
}
