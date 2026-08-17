import { cn } from "@/lib/utils";
import Image from "next/image";

type BrandLogoVariant = "header" | "footer" | "sidebar" | "icon";

const sizing: Record<BrandLogoVariant, { className: string; sizes: string }> = {
  header: { className: "h-[30px] w-[106px]", sizes: "106px" },
  footer: { className: "h-[28px] w-[99px]", sizes: "99px" },
  sidebar: { className: "h-[25px] w-[88px]", sizes: "88px" },
  icon: { className: "h-8 w-8", sizes: "32px" },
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
      className={cn(
        "relative isolate inline-flex shrink-0 items-center justify-center",
        size.className,
        glow &&
          "before:absolute before:inset-[-9px] before:-z-10 before:rounded-xl before:bg-cv-accent/14 before:blur-xl before:content-[''] after:absolute after:inset-[-2px] after:-z-10 after:rounded-lg after:bg-cv-gold/5 after:content-['']",
        iconOnly &&
          "rounded-lg bg-cv-accent/10 shadow-[0_0_22px_rgba(229,184,58,0.18)] ring-1 ring-cv-gold-muted/45",
        className,
      )}
    >
      <Image
        src={iconOnly ? "/logo.png" : "/logo2.png"}
        alt="CreatVid"
        fill
        sizes={size.sizes}
        priority={variant === "header"}
        className="object-contain"
      />
    </span>
  );
}
