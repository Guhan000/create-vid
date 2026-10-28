import { DEMO_TEXT, HomeCard, MockPage, UpNextRow } from "./YouTubeMock";

// Static snapshot of the thumbnail preview for /tools cards and blog embeds:
// the sample thumbnail on Home and, much smaller, in the Up next column.

export function ThumbnailPreview(): React.ReactElement {
  return (
    <div className="w-full max-w-[420px]" aria-hidden>
      <MockPage theme="dark" className="flex flex-col gap-4 rounded-lg border border-cv-border p-4">
        <HomeCard src={{ kind: "demo" }} text={DEMO_TEXT} width={388} />
        <div className="border-t border-cv-border pt-4">
          <UpNextRow src={{ kind: "demo" }} text={DEMO_TEXT} width={168} />
        </div>
      </MockPage>
    </div>
  );
}
