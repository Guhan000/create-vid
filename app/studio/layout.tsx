import type { Metadata } from "next";
import { Archivo, Instrument_Sans, Instrument_Serif } from "next/font/google";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { isStudioAuth } from "@/lib/auth/backend";
import { StudioShell } from "./_components/StudioShell";

const serif = Instrument_Serif({ weight: "400", style: ["normal", "italic"], subsets: ["latin"], variable: "--font-instrument-serif", display: "swap" });
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument-sans", display: "swap" });
const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = { title: { default: "Studio", template: "%s · CreatVid Studio" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Studio app frame (R1b). Only exists when the build uses the Studio
 * backend; every page under it is signed-in only. Credits are read once per
 * full load; pages that spend or buy credits call router.refresh().
 */
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  if (!isStudioAuth) notFound();
  const [{ requireStudioUser }, { getStudioD1 }, { refreshAccount }, { PUBLIC_BILLING_PLANS }, { userDb }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/credits/ledger"),
    import("@/lib/billing/credits"),
    import("@/lib/db"),
  ]);
  const user = await requireStudioUser("/studio");
  const d1 = await getStudioD1();
  const [account, recentRows] = await Promise.all([
    refreshAccount(d1, user.id).catch(() => null),
    userDb(d1, user.id).legacyVideos.latest(5).catch(() => []),
  ]);
  const recent = recentRows.map((v) => ({ id: v.id, title: v.title || v.prompt.split("\n")[0]?.slice(0, 60) || "Untitled" }));
  const top = PUBLIC_BILLING_PLANS[PUBLIC_BILLING_PLANS.length - 1]?.id;
  const plan = PUBLIC_BILLING_PLANS.find((p) => p.id === account?.plan_id) ?? null;
  const collapsed = (await cookies()).get("st-nav")?.value === "collapsed";

  return (
    <div className={`studio-root ${serif.variable} ${sans.variable} ${display.variable} min-h-dvh`}>
      <StudioShell
        user={{ email: user.email, name: user.name ?? "", image: user.image ?? null }}
        balance={account?.balance ?? null}
        planName={plan?.name ?? null}
        canUpgrade={account?.plan_id !== top}
        initialCollapsed={collapsed}
        recent={recent}
      >
        {children}
      </StudioShell>
    </div>
  );
}
