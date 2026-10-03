import {
  Clapperboard,
  CreditCard,
  FolderOpen,
  Home,
  Send,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (path: string) => boolean;
};

/** Primary work surfaces. */
export const primaryNav: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: Home, isActive: (p) => p === "/dashboard" },
  {
    href: "/dashboard/create/faceless",
    label: "Create",
    icon: Clapperboard,
    isActive: (p) => p.startsWith("/dashboard/create"),
  },
  {
    href: "/dashboard/history",
    label: "Projects",
    icon: FolderOpen,
    isActive: (p) => p.startsWith("/dashboard/history") || p.startsWith("/dashboard/library"),
  },
  {
    href: "/dashboard/schedule-post",
    label: "Schedule",
    icon: Send,
    isActive: (p) => p.startsWith("/dashboard/schedule-post") || p.startsWith("/dashboard/auto-post"),
  },
];

/** Account surfaces, below a divider. */
export const accountNav: NavItem[] = [
  {
    href: "/dashboard/billing",
    label: "Billing",
    icon: CreditCard,
    isActive: (p) => p.startsWith("/dashboard/billing"),
  },
  {
    href: "/dashboard/account",
    label: "Settings",
    icon: Settings,
    isActive: (p) => p.startsWith("/dashboard/account"),
  },
];

/** Top-bar breadcrumb: [section, page?]. First match wins. */
const crumbs: { match: (p: string) => boolean; trail: string[] }[] = [
  { match: (p) => p.startsWith("/dashboard/create/faceless"), trail: ["Create", "Faceless"] },
  { match: (p) => p.startsWith("/dashboard/create/avatar"), trail: ["Create", "Avatar"] },
  { match: (p) => p.startsWith("/dashboard/create/talking-character"), trail: ["Create", "Talking Character"] },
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
