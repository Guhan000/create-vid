"use client";

import { Button, ButtonLink } from "@/app/components/ui/Button";
import { SystemMessage } from "@/app/components/SystemMessage";
import { RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { canReloadForStaleDeploy, isStaleDeployError, reloadForStaleDeploy } from "@/lib/stale-deploy";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.ReactElement {
  // A file from the previous deploy is gone: reload once for the new build
  // instead of showing the error (falls back to it if a reload already ran).
  const [reloading] = useState(() => isStaleDeployError(error) && canReloadForStaleDeploy());
  useEffect(() => {
    console.error(error);
    if (reloading) reloadForStaleDeploy();
  }, [error, reloading]);

  if (reloading) {
    return (
      <SystemMessage
        code="Update"
        title="Loading the latest version"
        description="CreatVid was just updated. Reloading this page…"
        actions={null}
      />
    );
  }

  return (
    <SystemMessage
      code="500"
      title="Something went wrong on our side"
      description={
        <>
          Try again in a moment. If it keeps happening, send us this reference:{" "}
          <span className="font-mono text-cv-text-primary">{error.digest ?? "unknown"}</span>
        </>
      }
      actions={
        <>
          <Button onClick={reset} icon={<RotateCcw />}>
            Try again
          </Button>
          <ButtonLink href="/" variant="secondary">
            Back to home
          </ButtonLink>
        </>
      }
    />
  );
}
