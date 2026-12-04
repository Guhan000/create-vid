import type { Metadata } from "next";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "../_components/PageHeader";
import { Segmented } from "../_components/Segmented";
import { block, btnSecondary, pageWrap } from "../_components/ui";
import { ProfileForm } from "./ProfileForm";
import { DefaultsForm } from "./DefaultsForm";

export const metadata: Metadata = { title: "Settings" };

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "defaults", label: "Defaults" },
  { id: "affiliate", label: "Affiliate" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Main panel color without '#', so the Affonso embed blends in. */
const EMBED_BG = "111113";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: raw } = await searchParams;
  const tab: Tab = TABS.some((t) => t.id === raw) ? (raw as Tab) : "profile";
  const [{ requireStudioUser }, { getStudioD1 }, { userDb }] = await Promise.all([import("@/lib/auth/session"), import("@/lib/db/runtime"), import("@/lib/db")]);
  const user = await requireStudioUser("/settings");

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
        className="h-[760px] w-full rounded-2xl border border-st-line"
      />
    ) : (
      <div className={`${block} flex flex-col items-start gap-4 p-6`}>
        <p className="text-[15px] text-st-text">Earn 20% of every subscription payment from creators you refer.</p>
        <a
          href={AFFONSO_PORTAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={btnSecondary}
        >
          Open affiliate portal
          <ArrowUpRight size={16} weight="bold" />
        </a>
      </div>
    );
  }

  return (
    <div className={`${pageWrap} max-w-[920px] gap-8`}>
      <PageHeader title="Settings" line="Your profile, creation defaults and referrals." />
      <Segmented id="settings-tabs" label="Settings" value={tab} items={TABS.map((t) => ({ id: t.id, label: t.label, href: t.id === "profile" ? "/settings" : `/settings?tab=${t.id}` }))} />
      {body}
    </div>
  );
}
