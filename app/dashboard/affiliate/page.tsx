import { buttonClasses } from "@/app/components/ui/Button";
import { PageContainer, PageHeader } from "@/app/components/ui/layout/Page";
import { createEmbedToken } from "@/lib/affiliate/affonso";
import { AFFONSO_PORTAL_URL } from "@/lib/affiliate/program";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Affiliate - CreatVid",
};

/** Page background (--background) without '#', so the embed blends in. */
const EMBED_BG = "09090B";

function displayName(metadata: Record<string, unknown>): string | null {
  for (const value of [metadata.full_name, metadata.name]) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

/**
 * Affonso's embedded affiliate dashboard: referral link, stats and rewards.
 * The server mints a 30-minute token per page load; the API key never
 * reaches the browser. Without a token, it links to the hosted portal.
 */
export default async function AffiliatePage(): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const token = user?.email
    ? await createEmbedToken({ id: user.id, email: user.email, name: displayName(user.user_metadata ?? {}) })
    : null;

  const src = token
    ? `https://affonso.io/embed/referrals?${new URLSearchParams({ token, theme: "dark", lang: "en", bg: EMBED_BG })}`
    : null;

  return (
    <PageContainer className="gap-8">
      <PageHeader
        title="Affiliate"
        description="Share your link and earn 20% of every subscription payment from creators you refer, for as long as they stay subscribed."
      />

      {src ? (
        <iframe
          title="CreatVid affiliate dashboard"
          src={src}
          allow="clipboard-write"
          className="h-[760px] w-full rounded-lg border-0"
        />
      ) : (
        <div className="flex flex-col items-start gap-4 border-y border-cv-border py-8">
          <p className="max-w-[52ch] text-pretty text-body text-cv-text-secondary">
            Your affiliate dashboard could not load right now. You can sign in to the affiliate portal with the same email instead.
          </p>
          <a
            href={AFFONSO_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            Open affiliate portal
            <ArrowUpRight aria-hidden />
          </a>
        </div>
      )}
    </PageContainer>
  );
}
