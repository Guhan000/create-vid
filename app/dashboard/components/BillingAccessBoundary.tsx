"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { BillingAccess } from "@/lib/billing/access";

export function BillingAccessBoundary({ access, children }: { access: BillingAccess; children: React.ReactNode }) {
  const path = usePathname();
  if (!access.blocked || path.startsWith("/dashboard/billing")) return <>{children}</>;
  const creating = path.startsWith("/dashboard/create");
  return <>
    <div role="alert" className="mb-4 rounded-xl border border-cv-border bg-cv-bg-elevated p-4 text-sm text-cv-text-primary">
      <p>{access.message}</p>
      <Link href="/dashboard/billing" className="mt-2 inline-block font-semibold text-cv-gold-bright underline">Review billing and restore access</Link>
    </div>
    {!creating && children}
  </>;
}
