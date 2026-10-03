"use client";

import { Button, ButtonLink } from "@/app/components/ui/Button";
import { SystemMessage } from "@/app/components/SystemMessage";
import { RotateCcw } from "lucide-react";
import { useEffect } from "react";

export default function RootError({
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
