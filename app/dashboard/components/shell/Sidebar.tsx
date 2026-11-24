"use client";

import { FullLogo, LogoIcon } from "@/app/components/BrandLogo";
import { buttonClasses, IconButton } from "@/app/components/ui/Button";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { cn } from "@/lib/utils";
import { CoinIcon, CrownIcon } from "@/app/components/icons/BrandIcons";
import { ArrowUpRight, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import Link from "next/link";
import { AccountMenu } from "./AccountMenu";
import { accountNav, primaryNav, type NavItem } from "./nav";

function NavLink({
  item,
  active,
  compact,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  compact: boolean;
  onNavigate?: () => void;
}): React.ReactElement {
  const Icon = item.icon;
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      aria-label={compact ? item.label : undefined}
      className={cn(
        "group flex h-9 items-center rounded-md text-body font-medium transition-colors duration-fast ease-cv pointer-coarse:h-11",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        compact ? "w-10 justify-center" : "gap-3 px-2.5",
        active
          ? "bg-cv-bg-elevated text-cv-text-primary"
          : "text-cv-text-secondary hover:bg-cv-bg-elevated/60 hover:text-cv-text-primary",
      )}
    >
      <Icon
        weight={active ? "fill" : "regular"}
        className={cn(
          "size-5 shrink-0 transition-colors duration-fast",
          active ? "text-cv-accent" : "text-cv-text-tertiary group-hover:text-cv-text-secondary",
        )}
        aria-hidden
      />
      {compact ? null : <span className="min-w-0 truncate">{item.label}</span>}
    </Link>
  );
  return compact ? (
    <Tooltip content={item.label} side="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

function RailHomeLink({ className }: { className?: string }): React.ReactElement {
  return (
    <Link
      href="/dashboard"
      aria-label="CreatVid home"
      className={cn(
        "flex size-10 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        className,
      )}
    >
      <LogoIcon size={24} decorative />
    </Link>
  );
}

/**
 * New video. Primary everywhere except inside the create flow, where the
 * page's Generate button is the one gold action on screen.
 */
function NewVideoButton({
  compact,
  inCreateFlow,
  onNavigate,
}: {
  compact: boolean;
  inCreateFlow: boolean;
  onNavigate?: () => void;
}): React.ReactElement {
  const variant = inCreateFlow ? "secondary" : "primary";
  if (compact) {
    return (
      <Tooltip content="New video" side="right">
        <Link
          href="/dashboard/create/faceless"
          aria-label="New video"
          className={buttonClasses({ variant, size: "md", iconOnly: true })}
        >
          <Plus />
        </Link>
      </Tooltip>
    );
  }
  return (
    <Link
      href="/dashboard/create/faceless"
      onClick={onNavigate}
      className={buttonClasses({ variant, size: "md", className: "w-full" })}
    >
      <Plus />
      New video
    </Link>
  );
}

/** Balance + the next money action. Low (0) balance switches to the warning tone. */
function CreditsBlock({
  credits,
  isSubscribed,
  compact,
  onNavigate,
}: {
  credits: number;
  isSubscribed: boolean;
  compact: boolean;
  onNavigate?: () => void;
}): React.ReactElement {
  const balance = Math.max(0, Math.floor(credits));
  const empty = balance <= 0;
  const formatted = balance.toLocaleString("en-US");

  if (compact) {
    return (
      <Tooltip content={`${formatted} credits`} side="right">
        <Link
          href="/dashboard/billing"
          aria-label={`${formatted} credits. Open billing`}
          className="flex w-10 flex-col items-center gap-0.5 rounded-md py-1.5 transition-colors duration-fast ease-cv hover:bg-cv-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
        >
          <CoinIcon className={cn("size-[18px]", empty && "opacity-60 grayscale")} />
          <span
            className={cn(
              "max-w-full truncate font-mono text-caption font-semibold tabular-nums",
              empty ? "text-cv-warning" : "text-cv-text-primary",
            )}
          >
            {balance > 9999 ? `${Math.floor(balance / 1000)}k` : formatted}
          </span>
        </Link>
      </Tooltip>
    );
  }

  return (
    <div
      className={cn(
        "rounded-lg border bg-cv-bg-deep/60 p-3",
        empty ? "border-cv-warning/40" : "border-cv-border",
      )}
    >
      <Link
        href="/dashboard/billing"
        onClick={onNavigate}
        aria-label={`${formatted} credits. Open billing`}
        className="group -m-1 flex items-center justify-between gap-2 rounded-md p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
      >
        <span className="flex min-w-0 items-center gap-2">
          <CoinIcon className={cn("size-[18px] shrink-0", empty && "opacity-60 grayscale")} />
          <span
            className={cn(
              "truncate font-mono text-title font-semibold tabular-nums",
              empty ? "text-cv-warning" : "text-cv-accent",
            )}
          >
            {formatted}
          </span>
          <span className="text-caption text-cv-text-tertiary">credits</span>
        </span>
        {isSubscribed ? (
          <span className="flex shrink-0 items-center gap-0.5 text-caption font-medium text-cv-text-secondary transition-colors duration-fast group-hover:text-cv-text-primary">
            Add
            <ArrowUpRight className="size-3.5" aria-hidden />
          </span>
        ) : null}
      </Link>
      {isSubscribed ? null : (
        <Link
          href="/dashboard/billing"
          onClick={onNavigate}
          className={buttonClasses({ variant: "secondary", size: "sm", className: "mt-3 w-full [&_svg]:size-4" })}
        >
          <CrownIcon />
          Upgrade plan
        </Link>
      )}
    </div>
  );
}

/**
 * Sidebar body, shared by the desktop rail (expanded 240 / collapsed 64), the
 * tablet rail (always collapsed, no toggle) and the phone drawer (always
 * expanded). Top: brand + New video. Middle: navigation. Bottom: credits and
 * the account menu (the desktop has no top bar; the phone drawer leaves it to
 * the phone top bar).
 */
export function SidebarContent({
  pathname,
  collapsed,
  onToggleCollapsed,
  onNavigate,
  isSubscribed,
  credits,
  userEmail,
  userAvatarUrl,
}: {
  pathname: string;
  collapsed: boolean;
  /** Omit in the phone drawer and the tablet rail. */
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
  isSubscribed: boolean;
  credits: number;
  userEmail: string;
  userAvatarUrl: string | null;
}): React.ReactElement {
  const compact = collapsed && !onNavigate;
  const inCreateFlow = pathname.startsWith("/dashboard/create");

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn(
          "flex h-14 shrink-0 items-center",
          compact ? "justify-center px-3" : "justify-between pl-4 pr-3",
        )}
      >
        {compact ? (
          // Tablet rail has no collapse toggle: the mark takes the header slot.
          onToggleCollapsed ? null : <RailHomeLink />
        ) : (
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
          >
            <FullLogo variant="sidebar" />
          </Link>
        )}
        {onToggleCollapsed ? (
          <Tooltip content={collapsed ? "Expand sidebar" : "Collapse sidebar"} side="right">
            <IconButton
              size="sm"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              aria-controls="dashboard-sidebar"
              onClick={onToggleCollapsed}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </IconButton>
          </Tooltip>
        ) : null}
      </div>

      {compact && onToggleCollapsed ? <RailHomeLink className="mx-auto mb-2" /> : null}

      <div className={cn("shrink-0 pb-3 pt-1", compact ? "flex justify-center px-3" : "px-3")}>
        <NewVideoButton compact={compact} inCreateFlow={inCreateFlow} onNavigate={onNavigate} />
      </div>

      <nav
        aria-label="Dashboard"
        className={cn(
          "cv-scrollbar-dashboard flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden py-2",
          compact ? "items-center px-3" : "px-3",
        )}
      >
        {primaryNav.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={item.isActive(pathname)}
            compact={compact}
            onNavigate={onNavigate}
          />
        ))}
        <div className={cn("my-2 h-px bg-cv-border", compact ? "w-8" : "mx-1")} role="separator" />
        {accountNav.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={item.isActive(pathname)}
            compact={compact}
            onNavigate={onNavigate}
          />
        ))}
      </nav>

      <div className={cn("flex shrink-0 flex-col gap-2 p-3", compact && "items-center")}>
        <CreditsBlock credits={credits} isSubscribed={isSubscribed} compact={compact} onNavigate={onNavigate} />
        {/* Phone drawer (onNavigate set): no account menu here. The phone top bar
            already has it, and a dropdown inside the drawer opened behind it. */}
        {onNavigate ? null : (
          <AccountMenu
            userEmail={userEmail}
            avatarUrl={userAvatarUrl}
            isSubscribed={isSubscribed}
            compact={compact}
          />
        )}
      </div>
    </div>
  );
}
