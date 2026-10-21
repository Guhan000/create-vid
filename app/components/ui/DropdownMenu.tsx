"use client";

import { cn } from "@/lib/utils";
import * as Radix from "@radix-ui/react-dropdown-menu";
import Link from "next/link";

/**
 * Row actions, account menu, overflow menus. Rendered in a portal so it is
 * never clipped by overflow containers.
 *
 *   <DropdownMenu trigger={<IconButton aria-label="More actions"><MoreHorizontal /></IconButton>}>
 *     <DropdownMenuItem icon={<Download />} onSelect={…}>Download</DropdownMenuItem>
 *     <DropdownMenuSeparator />
 *     <DropdownMenuItem tone="danger" icon={<Trash2 />}>Delete</DropdownMenuItem>
 *   </DropdownMenu>
 */
export function DropdownMenu({
  trigger,
  children,
  align = "end",
  side = "bottom",
  className,
}: {
  trigger: React.ReactElement;
  children: React.ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
}): React.ReactElement {
  return (
    <Radix.Root>
      <Radix.Trigger asChild>{trigger}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          align={align}
          side={side}
          sideOffset={6}
          collisionPadding={12}
          className={cn(
            "cv-animate-pop z-dropdown min-w-[200px] rounded-lg border border-cv-border-strong bg-cv-bg-elevated p-1.5 shadow-popover focus:outline-none",
            className,
          )}
        >
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

const itemClass = (tone: "default" | "danger"): string =>
  cn(
    "flex h-8 w-full cursor-pointer select-none items-center gap-2.5 rounded-sm px-2 text-body font-medium outline-none transition-colors duration-fast pointer-coarse:h-11",
    "data-[disabled]:pointer-events-none data-[disabled]:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0",
    tone === "danger"
      ? "text-cv-danger data-[highlighted]:bg-cv-danger/10"
      : "text-cv-text-secondary data-[highlighted]:bg-cv-bg-card data-[highlighted]:text-cv-text-primary [&_svg]:text-cv-text-tertiary",
  );

export function DropdownMenuItem({
  icon,
  tone = "default",
  onSelect,
  disabled,
  children,
}: {
  icon?: React.ReactNode;
  tone?: "default" | "danger";
  onSelect?: (event: Event) => void;
  disabled?: boolean;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <Radix.Item className={itemClass(tone)} onSelect={onSelect} disabled={disabled}>
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </Radix.Item>
  );
}

export function DropdownMenuLinkItem({
  href,
  icon,
  children,
}: {
  href: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <Radix.Item asChild className={itemClass("default")}>
      <Link href={href}>
        {icon}
        <span className="min-w-0 flex-1 truncate">{children}</span>
      </Link>
    </Radix.Item>
  );
}

export function DropdownMenuSeparator(): React.ReactElement {
  return <Radix.Separator className="-mx-1.5 my-1.5 h-px bg-cv-border" />;
}

export function DropdownMenuLabel({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <Radix.Label className="px-2 pb-1 pt-1.5 text-caption font-medium text-cv-text-tertiary">
      {children}
    </Radix.Label>
  );
}
