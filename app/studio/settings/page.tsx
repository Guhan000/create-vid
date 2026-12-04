import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { ProfileForm } from "./ProfileForm";
import { DefaultsForm } from "./DefaultsForm";

export const metadata: Metadata = { title: "Settings" };

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "defaults", label: "Defaults" },
  { id: "affiliate", label: "Affiliate" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Studio background without '#', so the Affonso embed blends in. */
const EMBED_BG = "0A0908";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: raw } = await searchParams;
  const tab: Tab = TABS.some((t) => t.id === raw) ? (raw as Tab) : "profile";
  const [{ requireStudioUser }, { getStudioD1 }, { userDb }] = await Promise.all([import("@/lib/auth/session"), import("@/lib/db/runtime"), import("@/lib/db")]);
  const user = await requireStudioUser("/studio/settings");

  let body: React.ReactNode;
  if (tab === "profile") {
    body = <ProfileForm name={user.name ?? ""} email={user.email} image={user.image ?? null} />;
  } else if (tab === "defaults") {
    const account = await userDb(await getStudioD1(), user.id).credits.account();
    body = <DefaultsForm planId={account?.planId ?? null} />;
  } else {
    const [{ createEmbedToken }, { AFFONSO_PORTAL_URL }] = await Promise.all([import("@/lib/affiliate/affonso"), import("@/lib/affiliate/program")]);
    const token = await createEmbedToken({ id: user.id, email: user.email, name: user.name?.trim() || null });
    body = token ? (
      <iframe
        title="Affiliate dashboard"
        src={`https://affonso.io/embed/referrals?${new URLSearchParams({ token, theme: "dark", lang: "en", bg: EMBED_BG })}`}
        allow="clipboard-write"
        className="h-[760px] w-full rounded-3xl border border-st-line"
      />
    ) : (
      <div className="flex flex-col items-start gap-4 rounded-3xl border border-st-line bg-st-surface p-6">
        <p className="text-[14px] text-st-text-2">Earn 20% of every subscription payment from creators you refer.</p>
        <a
          href={AFFONSO_PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-10 items-center gap-2 rounded-full border border-st-line px-5 text-[14px] text-st-text hover:border-st-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60"
        >
          Open affiliate portal
          <ArrowUpRight size={16} weight="light" />
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-8 px-4 py-10 sm:px-8">
      <h1 className="font-st-serif text-[40px] leading-none">Settings</h1>
      <nav aria-label="Settings" className="flex gap-6 border-b border-st-line">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === "profile" ? "/studio/settings" : `/studio/settings?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={`-mb-px border-b pb-3 text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60 ${
              tab === t.id ? "border-st-gold text-st-text" : "border-transparent text-st-text-3 hover:text-st-text"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {body}
    </div>
  );
}
