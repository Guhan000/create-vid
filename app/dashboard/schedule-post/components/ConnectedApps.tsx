"use client";

import { Badge } from "@/app/components/ui/Badge";
import { buttonClasses } from "@/app/components/ui/Button";
import { captureEvent } from "@/lib/analytics/track";
import { Spinner } from "@/app/components/ui/Spinner";
import { Tooltip } from "@/app/components/ui/Tooltip";
import type { SocialPlatformId } from "@/lib/types/database";
import { Plus, Unplug } from "lucide-react";
import { useEffect, useState } from "react";
import type { ConnectedSocialAccount, SchedulePageData } from "../actions";
import { PLATFORM_LABEL, PlatformTile, VISIBLE_PLATFORMS } from "./schedule-ui";

export function ConnectedApps({ data, pending, busyKey, onDisconnect }: {
  data: SchedulePageData;
  pending: boolean;
  busyKey: string | null;
  onDisconnect: (account: ConnectedSocialAccount) => void;
}): React.ReactElement {
  // Visual only: shows a spinner on the card whose OAuth redirect is starting.
  const [connecting, setConnecting] = useState<SocialPlatformId | null>(null);
  useEffect(() => {
    // Back-navigation from the provider can restore this page from bfcache; clear the spinner then.
    const reset = (): void => setConnecting(null);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const connectedCount = VISIBLE_PLATFORMS.filter((platform) => data.accounts.some((account) => account.platform === platform && account.status === "connected")).length;

  return <section aria-labelledby="connected-apps-title" className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <div className="min-w-0">
        <h2 id="connected-apps-title" className="text-section font-semibold text-cv-text-primary">Connected apps</h2>
        <p className="mt-1 text-body text-cv-text-secondary">Connect the accounts CreatVid may publish to.</p>
      </div>
      <span className="text-caption text-cv-text-tertiary"><span className="font-mono tabular-nums text-cv-text-secondary">{connectedCount}</span> of {VISIBLE_PLATFORMS.length} channels connected</span>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3 2xl:grid-cols-5">{VISIBLE_PLATFORMS.map((platform) => {
      const accounts = data.accounts.filter((account) => account.platform === platform);
      const enabled = data.availability[platform];
      return <div key={platform} className="flex min-w-0 flex-col rounded-lg border border-cv-border bg-cv-bg-card p-3 transition-colors sm:p-4 duration-fast ease-cv hover:border-cv-border-strong">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <PlatformTile platform={platform} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-cv-text-primary">{PLATFORM_LABEL[platform]}</p>
            <p className="truncate text-caption text-cv-text-tertiary">{enabled ? `${accounts.length} connected` : "Private beta"}</p>
          </div>
          {enabled && accounts.length > 0 ? <Badge tone="success" className="max-sm:hidden">Live</Badge> : null}
        </div>
        {accounts.length > 0 ? <ul className="mt-3 space-y-2">{accounts.map((account) => {
          const name = account.displayName ?? "Connected account";
          const busy = pending && busyKey === `disconnect:${account.id}`;
          return <li key={account.id} className="flex items-center gap-2 rounded-md border border-cv-border bg-cv-bg-deep/50 p-2">
            {/* Provider profile images use short-lived remote hosts that cannot be safely allowlisted. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {account.picture ? <img src={account.picture} alt="" className="size-7 shrink-0 rounded-full object-cover" />
              : <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/8 text-caption font-semibold uppercase text-cv-text-secondary">{name.charAt(0)}</span>}
            <Tooltip content={<span className="block break-words"><span className="block font-semibold">{name}</span>{account.email ? <span className="block text-cv-text-secondary">{account.email}</span> : null}{account.status !== "connected" ? <span className="block text-cv-warning">Status: {account.status}</span> : null}</span>}>
              <span tabIndex={0} className="min-w-0 flex-1 truncate rounded-xs text-caption text-cv-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">{name}</span>
            </Tooltip>
            <Tooltip content={`Disconnect ${name}`}>
              <button type="button" disabled={pending} onClick={() => onDisconnect(account)} aria-label={`Disconnect ${name}`}
                className="cv-hit relative flex size-7 shrink-0 items-center justify-center rounded-sm text-cv-text-tertiary transition-colors duration-fast ease-cv hover:bg-cv-danger/10 hover:text-cv-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent disabled:opacity-45">
                {busy ? <Spinner className="size-3.5" /> : <Unplug aria-hidden className="size-3.5" />}
              </button>
            </Tooltip>
          </li>;
        })}</ul> : null}
        <div className="mt-auto pt-4">
          {enabled ? <a href={`/api/social/${platform}/connect`} onClick={() => {
            captureEvent("social_connection_started", { platform });
            setConnecting(platform);
          }} aria-busy={connecting === platform || undefined}
            className={buttonClasses({ variant: accounts.length ? "secondary" : "primary", size: "sm", className: "w-full" })}>
            {connecting === platform ? <Spinner className="size-3.5" /> : <Plus aria-hidden />}
            {accounts.length ? "Add another" : <>Connect<span className="max-sm:hidden"> {PLATFORM_LABEL[platform]}</span></>}
          </a>
            : <div className="rounded-md border border-dashed border-cv-border px-2 py-2 text-center text-caption text-cv-text-tertiary sm:px-3">Enable after platform approval</div>}
        </div>
      </div>;
    })}</div>
  </section>;
}
