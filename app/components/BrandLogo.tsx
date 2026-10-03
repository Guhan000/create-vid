import { cn } from "@/lib/utils";
import Image from "next/image";

type FullLogoVariant = "header" | "footer" | "sidebar";

const sizes: Record<
  FullLogoVariant,
  { height: string; icon: number; gap: string; text: string }
> = {
  header: { height: "h-10", icon: 32, gap: "gap-[5px]", text: "text-[21px]" }, // design-tokens-ignore: logo lockup
  footer: { height: "h-9", icon: 30, gap: "gap-[5px]", text: "text-[19px]" }, // design-tokens-ignore: logo lockup
  sidebar: { height: "h-8", icon: 28, gap: "gap-1", text: "text-[17px]" }, // design-tokens-ignore: logo lockup
};

export function LogoIcon({
  size = 32,
  decorative = false,
  priority = false,
  className,
}: {
  size?: number;
  decorative?: boolean;
  priority?: boolean;
  className?: string;
}): React.ReactElement {
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "CreatVid"}
      aria-hidden={decorative || undefined}
    >
      <Image
        src="/logo-mark.svg"
        alt=""
        width={size}
        height={size}
        priority={priority}
        unoptimized
        className="block h-full w-full object-contain"
      />
    </span>
  );
}

export function FullLogo({
  variant = "header",
  className,
}: {
  variant?: FullLogoVariant;
  className?: string;
}): React.ReactElement {
  const size = sizes[variant];

  return (
    <span
      role="img"
      aria-label="CreatVid"
      className={cn(
        "inline-flex shrink-0 select-none items-center whitespace-nowrap leading-none",
        size.height,
        size.gap,
        className,
      )}
    >
      <LogoIcon
        size={size.icon}
        decorative
        priority={variant === "header"}
      />
      <span
        aria-hidden="true"
        className={cn(
          "font-display font-bold tracking-[-0.025em] text-[#F5F5F5]", // design-tokens-ignore: logo lockup
          size.text,
        )}
      >
        Creat<span className="text-cv-accent">Vid</span>
      </span>
    </span>
  );
}
