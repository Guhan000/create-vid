import { getCreditAccount } from "@/lib/billing/server";
import { createClient } from "@/lib/supabase/server";
import { Coins, Mail, UserRound } from "lucide-react";

export default async function AccountPage(): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const account = user ? await getCreditAccount(supabase, user.id) : null;

  return (
    <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
      <div className="space-y-6">
        <div className="border-b border-cv-border pb-5">
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-cv-text-primary">
            Profile
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cv-text-secondary">
            Manage your workspace identity and credit balance.
          </p>
        </div>

        <section className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-cv-border bg-cv-gold-subtle text-cv-gold-bright">
                <UserRound className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-cv-text-primary">
                  {user?.email ?? "Signed out"}
                </p>
                <p className="text-xs text-cv-text-tertiary">CreatVid account</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-cv-border bg-cv-bg-deep/45 p-4">
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-cv-text-tertiary">
                  <Mail className="h-4 w-4 text-cv-text-tertiary" aria-hidden />
                  Email
                </div>
                <p className="truncate text-sm font-medium text-cv-text-primary">
                  {user?.email ?? "-"}
                </p>
              </div>
              <div className="rounded-xl border border-cv-border bg-cv-bg-deep/45 p-4">
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-cv-text-tertiary">
                  <Coins className="h-4 w-4 text-cv-gold-bright" aria-hidden />
                  Credits
                </div>
                <p className="font-mono text-2xl font-semibold tabular-nums text-cv-gold-bright">
                  {(account?.balance ?? 0).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
