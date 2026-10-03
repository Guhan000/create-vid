"use client";

import { Alert } from "@/app/components/ui/Alert";
import { Button } from "@/app/components/ui/Button";
import { PageContainer } from "@/app/components/ui/layout/Page";
import { RotateCcw } from "lucide-react";
import { useEffect } from "react";

/** Renders inside the dashboard shell, so navigation stays usable when one page fails. */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.ReactElement {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PageContainer>
      <Alert
        tone="danger"
        title="This page couldn't load"
        action={
          <Button variant="secondary" size="sm" onClick={reset} icon={<RotateCcw />}>
            Try again
          </Button>
        }
      >
        Your projects and credits are unaffected. Reference{" "}
        <span className="font-mono">{error.digest ?? "unknown"}</span>.
      </Alert>
    </PageContainer>
  );
}
