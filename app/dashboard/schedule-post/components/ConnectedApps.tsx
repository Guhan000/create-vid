"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { captureEvent } from "@/lib/analytics/track";
import { Spinner } from "@/app/components/ui/Spinner";
import { Tooltip } from "@/app/components/ui/Tooltip";
import type { SocialPlatformId } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { Plus, Unplug } from "lucide-react";
import { useEffect, useState } from "react";
import type { ConnectedSocialAccount, SchedulePageData } from "../actions";
import { CONNECT_HINT, PLATFORM_LABEL, PlatformTile, VISIBLE_PLATFORMS } from "./schedule-ui";

export function ConnectedApps({ data, pending, busyKey, onDisconnect, className }: {
  data: SchedulePageData;
  pending: boolean;
  busyKey: string | null;
  onDisconnect: (account: ConnectedSocialAccount) => void;
  className?: string;
}): React.ReactElement {
  // Visual only: shows a spinner on the row whose OAuth redirect is starting.
  const [connecting, setConnecting] = useState<SocialPlatformId | null>(null);
  useEffect(() => {
    // Back-navigation from the provider can restore this page from bfcache; clear the spinner then.
    const reset = (): void => setConnecting(null);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const connectedCount = VISIBLE_PLATFORMS.filter((platform) => data.accounts.some((account) => account.platform === platform && account.status === "connected")).length;
  // Live platforms first; any platform switched off by its env flag sorts last.
  const platforms = [...VISIBLE_PLATFORMS].sort((a, b) => Number(data.availability[b]) - Number(data.availability[a]));

  return <section aria-labelledby="connected-apps-title" className={cn("min-w-0", className)}>
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 id="connected-apps-title" className="text-section font-semibold text-cv-text-primary">Channels</h2>
      <span className="text-caption text-cv-text-tertiary"><span className="font-mono tabular-nums text-cv-text-secondary">{connectedCount}</span> of {VISIBLE_PLATFORMS.length} connected</span>
    </div>
    <ul className="divide-y divide-cv-border border-y border-cv-border">{platforms.map((platform) => {
      const accounts = data.accounts.filter((account) => account.platform === platform);
      const enabled = data.availability[platform];
      return <li key={platform} className="flex flex-col gap-2.5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={cn(!enabled && "opacity-55")}><PlatformTile platform={platform} size="sm" /></span>
          <div className="min-w-0 flex-1">
            <p className={cn("truncate text-body font-semibold", enabled ? "text-cv-text-primary" : "text-cv-text-secondary")}>{PLATFORM_LABEL[platform]}</p>
            <p className="text-caption text-cv-text-tertiary [text-wrap:pretty]">
              {!enabled ? "Coming soon"
                : accounts.length === 0 ? (CONNECT_HINT[platform] ? `Not connected · ${CONNECT_HINT[platform]}` : "Not connected")
                : <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-1.5 rounded-full bg-cv-success" />{accounts.length} {accounts.length === 1 ? "account" : "accounts"} live</span>}
            </p>
          </div>
          {enabled ? <a href={`/api/social/${platform}/connect`} onClick={() => {
            captureEvent("social_connection_started", { platform });
            setConnecting(platform);
          }} aria-busy={connecting === platform || undefined}
            aria-label={accounts.length ? `Add another ${PLATFORM_LABEL[platform]} account` : `Connect ${PLATFORM_LABEL[platform]}`}
            className={buttonClasses({ variant: accounts.length ? "ghost" : "secondary", size: "sm", className: "pointer-coarse:h-9" })}>
            {connecting === platform ? <Spinner className="size-3.5" /> : <Plus aria-hidden />}
            {accounts.length ? "Add" : "Connect"}
          </a> : null}
        </div>
        {accounts.length > 0 ? <ul className="flex flex-wrap gap-1.5 pl-10">{accounts.map((account) => {
          const name = account.displayName ?? "Connected account";
          const busy = pending && busyKey === `disconnect:${account.id}`;
          return <li key={account.id} className="flex min-w-0 max-w-full items-center gap-1.5 rounded-full bg-white/5 py-0.5 pl-0.5 pr-0.5">
            {/* Provider profile images use short-lived remote hosts that cannot be safely allowlisted. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {account.picture ? <img src={account.picture} alt="" className="size-6 shrink-0 rounded-full object-cover" />
              : <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/8 text-caption font-semibold uppercase text-cv-text-secondary">{name.replace(/^@/, "").charAt(0)}</span>}
            <Tooltip content={<span className="block break-words"><span className="block font-semibold">{name}</span>{account.email ? <span className="block text-cv-text-secondary">{account.email}</span> : null}{account.status !== "connected" ? <span className="block text-cv-warning">Status: {account.status}</span> : null}</span>}>
              <span tabIndex={0} className={cn("min-w-0 truncate rounded-xs text-caption focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                account.status === "connected" ? "text-cv-text-secondary" : "text-cv-warning")}>{name}</span>
            </Tooltip>
            <Tooltip content={`Disconnect ${name}`}>
              <button type="button" disabled={pending} onClick={() => onDisconnect(account)} aria-label={`Disconnect ${name}`}
                className="cv-hit relative flex size-6 shrink-0 items-center justify-center rounded-full text-cv-text-tertiary transition-colors duration-fast ease-cv hover:bg-cv-danger/10 hover:text-cv-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent disabled:opacity-45">
                {busy ? <Spinner className="size-3" /> : <Unplug aria-hidden className="size-3" />}
              </button>
            </Tooltip>
          </li>;
        })}</ul> : null}
      </li>;
    })}</ul>
  </section>;
}
