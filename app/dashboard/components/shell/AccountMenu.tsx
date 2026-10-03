"use client";

import { Avatar } from "@/app/components/ui/Avatar";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
} from "@/app/components/ui/DropdownMenu";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { ChevronsUpDown, CreditCard, LogOut, Settings, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

export function AccountMenu({
  userEmail,
  isSubscribed,
  compact,
}: {
  userEmail: string;
  isSubscribed: boolean;
  /** Icon-only trigger for the collapsed sidebar. */
  compact: boolean;
}): React.ReactElement {
  const router = useRouter();
  const planLabel = isSubscribed ? "Paid plan" : "Free plan";

  async function onLogout(): Promise<void> {
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <DropdownMenu
      side={compact ? "right" : "top"}
      align={compact ? "end" : "start"}
      className="w-[240px]"
      trigger={
        <button
          type="button"
          aria-label={compact ? `Account menu for ${userEmail}` : undefined}
          className={cn(
            "group flex min-w-0 items-center rounded-md text-left transition-colors duration-fast ease-cv",
            "hover:bg-cv-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent data-[state=open]:bg-cv-bg-elevated",
            compact ? "size-10 justify-center" : "w-full gap-3 p-2",
          )}
        >
          <Avatar name={userEmail} />
          {compact ? null : (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-label font-semibold text-cv-text-primary">
                  {userEmail}
                </span>
                <span className="block truncate text-caption text-cv-text-tertiary">{planLabel}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-cv-text-tertiary" aria-hidden />
            </>
          )}
        </button>
      }
    >
      <div className="flex items-center gap-3 px-2 pb-2 pt-1.5">
        <Avatar name={userEmail} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-body font-semibold text-cv-text-primary">{userEmail}</p>
          <p className="text-caption text-cv-text-tertiary">{planLabel}</p>
        </div>
      </div>
      <DropdownMenuSeparator />
      <DropdownMenuLinkItem href="/dashboard/account" icon={<Settings />}>
        Settings
      </DropdownMenuLinkItem>
      <DropdownMenuLinkItem href="/dashboard/billing" icon={<CreditCard />}>
        Billing &amp; credits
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
