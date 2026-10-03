import { ButtonLink } from "@/app/components/ui/Button";
import { SystemMessage } from "@/app/components/SystemMessage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Page not found — CreatVid",
};

export default function NotFound(): React.ReactElement {
  return (
    <SystemMessage
      code="404"
      title="This page doesn't exist"
      description="The link may be old, or the project was deleted. Your videos are safe in Projects."
      actions={
        <>
          <ButtonLink href="/dashboard">Go to dashboard</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            Back to home
          </ButtonLink>
        </>
      }
    />
  );
}
