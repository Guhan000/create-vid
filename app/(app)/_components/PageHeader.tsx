/** Page title row: title, an optional line under it, actions on the right. */
export function PageHeader({ title, line, children }: { title: string; line?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="st-title text-[28px] sm:text-[32px]">{title}</h1>
        {line ? <p className="text-[14px] text-st-text-2">{line}</p> : null}
      </div>
      {children ? <div className="flex flex-none items-center gap-2">{children}</div> : null}
    </header>
  );
}
