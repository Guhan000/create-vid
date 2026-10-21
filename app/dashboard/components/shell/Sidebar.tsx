"use client";

import { FullLogo, LogoIcon } from "@/app/components/BrandLogo";
import { buttonClasses, IconButton } from "@/app/components/ui/Button";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { cn } from "@/lib/utils";
import { CrownIcon } from "@/app/components/icons/BrandIcons";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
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
        "group flex h-9 items-center rounded-sm text-body font-medium transition-colors duration-fast ease-cv pointer-coarse:h-11",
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
        "flex size-10 items-center justify-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        className,
      )}
    >
      <LogoIcon size={24} decorative />
    </Link>
  );
}

/**
 * Sidebar body, shared by the desktop rail (expanded 240 / collapsed 64), the
 * tablet rail (always collapsed, no toggle) and the phone drawer (always
 * expanded).
 */
export function SidebarContent({
  pathname,
  collapsed,
  onToggleCollapsed,
  onNavigate,
  isSubscribed,
}: {
  pathname: string;
  collapsed: boolean;
  /** Omit in the phone drawer and the tablet rail. */
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
  isSubscribed: boolean;
}): React.ReactElement {
  const compact = collapsed && !onNavigate;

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

      {isSubscribed ? null : (
      <div className={cn("flex shrink-0 flex-col gap-2 border-t border-cv-border p-3", compact && "items-center")}>
        {compact ? (
          <Tooltip content="Upgrade plan" side="right">
            <Link
              href="/dashboard/billing"
              aria-label="Upgrade plan"
              className={buttonClasses({ variant: "secondary", size: "md", iconOnly: true, className: "[&_svg]:size-[18px]" })}
            >
              <CrownIcon />
            </Link>
          </Tooltip>
        ) : (
          <Link
            href="/dashboard/billing"
            onClick={onNavigate}
            className={buttonClasses({ variant: "secondary", size: "sm", className: "w-full [&_svg]:size-[18px]" })}
          >
            <CrownIcon />
            Upgrade plan
          </Link>
        )}
      </div>
      )}
    </div>
  );
}
