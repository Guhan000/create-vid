import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from "lucide-react";

type AlertTone = "info" | "success" | "warning" | "danger";

const tones: Record<AlertTone, { box: string; icon: LucideIcon; iconClass: string }> = {
  info: { box: "border-cv-info/30 bg-cv-info/8", icon: Info, iconClass: "text-cv-info" },
  success: { box: "border-cv-success/30 bg-cv-success/8", icon: CheckCircle2, iconClass: "text-cv-success" },
  warning: { box: "border-cv-warning/30 bg-cv-warning/8", icon: AlertTriangle, iconClass: "text-cv-warning" },
  danger: { box: "border-cv-danger/30 bg-cv-danger/8", icon: XCircle, iconClass: "text-cv-danger" },
};

/**
 * Inline notice. Prefer this over a modal for "not enough credits", failed
 * renders, missing channel connections. Title says what happened; body says
 * how to fix it; `action` is the fix.
 */
export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: AlertTone;
  title: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}): React.ReactElement {
  const { box, icon: Icon, iconClass } = tones[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center",
        box,
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 gap-3">
        <Icon className={cn("mt-0.5 size-4 shrink-0", iconClass)} aria-hidden />
        <div className="min-w-0">
          <p className="text-body font-semibold text-cv-text-primary">{title}</p>
          {children ? <div className="mt-0.5 text-body text-cv-text-secondary">{children}</div> : null}
        </div>
      </div>
      {action ? <div className="shrink-0 pl-7 sm:pl-0">{action}</div> : null}
    </div>
  );
}
