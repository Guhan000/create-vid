"use client";

import "./globals.css";
import { Button } from "@/app/components/ui/Button";
import { SystemMessage } from "@/app/components/SystemMessage";
import { RotateCcw } from "lucide-react";
import { withPostHog } from "@/lib/analytics/posthog-client";
import { useEffect } from "react";

/** Replaces the root layout when it fails, so it must render <html>/<body> itself. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.ReactElement {
  useEffect(() => {
    withPostHog((posthog) => {
      posthog.captureException(error);
    });
  }, [error]);

  return (
    <html lang="en">
      <body className="antialiased">
        <SystemMessage
          code="500"
          title="CreatVid couldn't load"
          description={
            <>
              Reload to try again. Reference:{" "}
              <span className="font-mono text-cv-text-primary">{error.digest ?? "unknown"}</span>
            </>
          }
          actions={
            <Button onClick={reset} icon={<RotateCcw />}>
              Reload
            </Button>
          }
        />
      </body>
    </html>
  );
}
