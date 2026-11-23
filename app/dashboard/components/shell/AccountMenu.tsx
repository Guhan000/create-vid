"use client";

import { Avatar } from "@/app/components/ui/Avatar";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
} from "@/app/components/ui/DropdownMenu";
import { cn } from "@/lib/utils";
import { CoinIcon, CrownIcon } from "@/app/components/icons/BrandIcons";
import { ChevronsUpDown, HandCoins, LogOut, Settings, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

export function AccountMenu({
  userEmail,
  avatarUrl = null,
  isSubscribed,
  compact,
  side,
  align,
}: {
  userEmail: string;
  avatarUrl?: string | null;
  isSubscribed: boolean;
  /** Avatar-only trigger (collapsed rail, phone header). */
  compact: boolean;
  /** Where the menu opens; defaults suit the sidebar footer row. */
  side?: "top" | "right" | "bottom";
  align?: "start" | "end";
}): React.ReactElement {
  const router = useRouter();
  const planLabel = isSubscribed ? "Paid plan" : "Free plan";

  async function onLogout(): Promise<void> {
    // Loaded on demand: the Supabase browser client (~200KB) is only needed to sign out,
    // so it stays out of every dashboard page's first-load JavaScript.
    const { createClient } = await import("@/lib/supabase/client");
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <DropdownMenu
      side={side ?? (compact ? "right" : "top")}
      align={align ?? (compact ? "end" : "start")}
      className="w-[240px]"
      trigger={
        <button
          type="button"
          aria-label={`Account menu for ${userEmail}`}
          className={cn(
            "group flex min-w-0 cursor-pointer items-center rounded-md text-left transition-[background-color,box-shadow] duration-fast ease-cv",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
            compact
              ? "size-9 justify-center rounded-full hover:ring-2 hover:ring-cv-border-strong data-[state=open]:ring-2 data-[state=open]:ring-cv-gold-muted"
              : "w-full gap-3 px-2 py-2 hover:bg-cv-bg-elevated data-[state=open]:bg-cv-bg-elevated",
          )}
        >
          <Avatar name={userEmail} src={avatarUrl} size={compact ? "lg" : "md"} className={compact ? "size-9" : undefined} />
          {compact ? null : (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-label font-semibold text-cv-text-primary">
                  {userEmail}
                </span>
                <span className="block truncate text-caption text-cv-text-tertiary">{planLabel}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-cv-text-tertiary transition-colors duration-fast group-hover:text-cv-text-secondary" aria-hidden />
            </>
          )}
        </button>
      }
    >
      <div className="flex items-center gap-3 px-2 pb-2 pt-1.5">
        <Avatar name={userEmail} src={avatarUrl} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-body font-semibold text-cv-text-primary">{userEmail}</p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-caption text-cv-text-secondary">
            {isSubscribed ? <CrownIcon className="size-3.5" /> : null}
            {planLabel}
          </p>
        </div>
      </div>
      <DropdownMenuSeparator />
      <DropdownMenuLinkItem href="/dashboard/account" icon={<Settings />}>
        Settings
      </DropdownMenuLinkItem>
      <DropdownMenuLinkItem href="/dashboard/billing" icon={<CoinIcon />}>
        Billing &amp; credits
      </DropdownMenuLinkItem>
      <DropdownMenuLinkItem href="/dashboard/affiliate" icon={<HandCoins />}>
        Affiliate
      </DropdownMenuLinkItem>
      <DropdownMenuLinkItem href="/privacy" icon={<ShieldCheck />}>
        Privacy policy
      </DropdownMenuLinkItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem icon={<LogOut />} onSelect={() => void onLogout()}>
        Log out
      </DropdownMenuItem>
    </DropdownMenu>
  );
}
