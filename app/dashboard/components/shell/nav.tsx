import type { Icon } from "@phosphor-icons/react";
import { CreditCardIcon } from "@phosphor-icons/react/dist/csr/CreditCard";
import { FilmSlateIcon } from "@phosphor-icons/react/dist/csr/FilmSlate";
import { FolderOpenIcon } from "@phosphor-icons/react/dist/csr/FolderOpen";
import { GearSixIcon } from "@phosphor-icons/react/dist/csr/GearSix";
import { HandCoinsIcon } from "@phosphor-icons/react/dist/csr/HandCoins";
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
    href: "/dashboard/affiliate",
    label: "Affiliate",
    icon: HandCoinsIcon,
    isActive: (p) => p.startsWith("/dashboard/affiliate"),
  },
  {
    href: "/dashboard/account",
    label: "Settings",
    icon: GearSixIcon,
    isActive: (p) => p.startsWith("/dashboard/account"),
  },
];
