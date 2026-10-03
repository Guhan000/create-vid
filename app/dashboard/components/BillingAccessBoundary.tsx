"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { BillingAccess } from "@/lib/billing/access";

export function BillingAccessBoundary({ access, children }: { access: BillingAccess; children: React.ReactNode }) {
  const path = usePathname();
  if (!access.blocked || path.startsWith("/dashboard/billing")) return <>{children}</>;
  const creating = path.startsWith("/dashboard/create");
  return <>
    <div role="alert" className="mx-auto mb-6 w-full max-w-page rounded-lg border border-cv-danger/30 bg-cv-danger/8 p-4 text-body text-cv-text-primary">
      <p>{access.message}</p>
      <Link href="/dashboard/billing" className="mt-2 inline-block rounded-xs font-semibold text-cv-text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">Review billing and restore access</Link>
    </div>
    {!creating && children}
  </>;
}
