import { createElement } from "react";
import type { Icon } from "@phosphor-icons/react";
import { CreditCardIcon } from "@phosphor-icons/react/dist/csr/CreditCard";
import { FilmSlateIcon } from "@phosphor-icons/react/dist/csr/FilmSlate";
import { FolderOpenIcon } from "@phosphor-icons/react/dist/csr/FolderOpen";
import { GearSixIcon } from "@phosphor-icons/react/dist/csr/GearSix";
import { HouseIcon } from "@phosphor-icons/react/dist/csr/House";
import { PaperPlaneTiltIcon } from "@phosphor-icons/react/dist/csr/PaperPlaneTilt";

/**
 * Sidebar icons come from Phosphor because it ships matching outline/filled
 * pairs: `regular` at rest, `fill` for the active item. Everything else in the
 * app stays on Lucide outline.
 */

export type NavItem = {
  href: string;
  label: string;
  icon: Icon;
  isActive: (path: string) => boolean;
};

/** Primary work surfaces. */
export const primaryNav: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: HouseIcon, isActive: (p) => p === "/dashboard" },
  {
    href: "/dashboard/create/faceless",
    label: "Create",
    icon: FilmSlateIcon,
    isActive: (p) => p.startsWith("/dashboard/create"),
  },
  {
    href: "/dashboard/history",
    label: "Projects",
    icon: FolderOpenIcon,
    isActive: (p) => p.startsWith("/dashboard/history") || p.startsWith("/dashboard/library"),
  },
  {
    href: "/dashboard/schedule-post",
    label: "Schedule",
    icon: PaperPlaneTiltIcon,
    isActive: (p) => p.startsWith("/dashboard/schedule-post") || p.startsWith("/dashboard/auto-post"),
  },
];

/** Account surfaces, below a divider. */
export const accountNav: NavItem[] = [
  {
    href: "/dashboard/billing",
    label: "Billing",
    icon: CreditCardIcon,
    isActive: (p) => p.startsWith("/dashboard/billing"),
  },
  {
    href: "/dashboard/account",
    label: "Settings",
    icon: GearSixIcon,
    isActive: (p) => p.startsWith("/dashboard/account"),
  },
];

/** Top-bar breadcrumb: [section, page?]. First match wins. */
const crumbs: { match: (p: string) => boolean; trail: string[] }[] = [
  { match: (p) => p.startsWith("/dashboard/create/faceless"), trail: ["Create", "Faceless"] },
  { match: (p) => p.startsWith("/dashboard/create/ai-film"), trail: ["Create", "AI Film"] },
  { match: (p) => p.startsWith("/dashboard/create/ai-clip"), trail: ["Create", "AI Clip"] },
  { match: (p) => p.startsWith("/dashboard/create/ugc"), trail: ["Create", "UGC"] },
  { match: (p) => p.startsWith("/dashboard/create/3d-character"), trail: ["Create", "3D Character"] },
  { match: (p) => p.startsWith("/dashboard/create/gameplay"), trail: ["Create", "Gameplay"] },
  { match: (p) => p.startsWith("/dashboard/create"), trail: ["Create"] },
  { match: (p) => p.startsWith("/dashboard/history") || p.startsWith("/dashboard/library"), trail: ["Projects"] },
  { match: (p) => p.startsWith("/dashboard/schedule-post") || p.startsWith("/dashboard/auto-post"), trail: ["Schedule"] },
  { match: (p) => p.startsWith("/dashboard/billing"), trail: ["Billing"] },
  { match: (p) => p.startsWith("/dashboard/account"), trail: ["Settings"] },
];

export function breadcrumbFor(path: string): string[] {
  return crumbs.find((c) => c.match(path))?.trail ?? ["Home"];
}

/** Icon of the nav section the path belongs to (for the top-bar breadcrumb). */
export function sectionIconFor(path: string): Icon {
  return [...primaryNav, ...accountNav].find((item) => item.isActive(path))?.icon ?? HouseIcon;
}

/** Renders the section icon for a path (keeps the lookup out of render-time component creation). */
export function SectionIcon({ path, className }: { path: string; className?: string }): React.ReactElement {
  return createElement(sectionIconFor(path), { className, weight: "regular" });
}
