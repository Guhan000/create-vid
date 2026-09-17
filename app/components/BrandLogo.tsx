import { cn } from "@/lib/utils";
import Image from "next/image";

type BrandLogoVariant = "header" | "footer" | "sidebar" | "icon";

const sizing: Record<
  BrandLogoVariant,
  {
    container: string;
    icon: string;
    iconWidth: number;
    iconHeight: number;
    text: string;
  }
> = {
  header: {
    container: "h-10 ",
    icon: "h-10 w-11",
    iconWidth: 44,
    iconHeight: 32,
    text: "text-[21px]",
  },
  footer: {
    container: "h-9 ",
    icon: "h-9 w-10",
    iconWidth: 40,
    iconHeight: 36,
    text: "text-[19px]",
  },
  sidebar: {
    container: "h-8",
    icon: "h-8 w-9",
    iconWidth: 36,
    iconHeight: 32,
    text: "text-[17px]",
  },
  icon: {
    container: "h-10 w-11",
    icon: "h-10 w-11",
    iconWidth: 44,
    iconHeight: 40,
    text: "",
  },
};

export function BrandLogo({
  variant = "header",
  glow = true,
  className,
}: {
  variant?: BrandLogoVariant;
  glow?: boolean;
  className?: string;
}): React.ReactElement {
  const size = sizing[variant];
  const iconOnly = variant === "icon";

  return (
    <span
      aria-label="CREATVID"
      role="img"
      className={cn(
        "inline-flex shrink-0 select-none items-center whitespace-nowrap leading-none",
        size.container,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative isolate inline-flex shrink-0 items-center justify-center",
          size.icon,
          glow &&
            "before:absolute before:inset-0 before:-z-10 before:rounded-lg before:bg-cv-accent/15 before:blur-md before:content-['']",
        )}
      >
        <Image
          src="/logo.png"
          alt=""
          width={size.iconWidth}
          height={size.iconHeight}
          sizes={`${size.iconWidth}px`}
          priority={variant === "header"}
          unoptimized
          className="block h-full w-full object-contain"
        />
      </span>

      {iconOnly ? null : (
        <span
          aria-hidden="true"
          className={cn(
            "font-display font-bold tracking-[-0.025em] text-cv-text-primary",
            size.text,
          )}
        >
          Creat<span className="text-cv-accent">Vid</span>
        </span>
      )}
    </span>
  );
}
