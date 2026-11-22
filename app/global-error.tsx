"use client";

import "./globals.css";
import { Button } from "@/app/components/ui/Button";
import { SystemMessage } from "@/app/components/SystemMessage";
import { RotateCcw } from "lucide-react";
import { withPostHog } from "@/lib/analytics/posthog-client";
import { useEffect, useState } from "react";
import { canReloadForStaleDeploy, isStaleDeployError, reloadForStaleDeploy } from "@/lib/stale-deploy";

/** Replaces the root layout when it fails, so it must render <html>/<body> itself. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.ReactElement {
  // Same stale-deploy recovery as app/error.tsx: reload once for the new build.
  const [reloading] = useState(() => isStaleDeployError(error) && canReloadForStaleDeploy());
  useEffect(() => {
    withPostHog((posthog) => {
      posthog.captureException(error);
    });
    if (reloading) reloadForStaleDeploy();
  }, [error, reloading]);

  return (
    <html lang="en">
      <body className="antialiased">
        {reloading ? (
          <SystemMessage
            code="Update"
            title="Loading the latest version"
            description="CreatVid was just updated. Reloading this page…"
            actions={null}
          />
        ) : (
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
        )}
      </body>
    </html>
  );
}
