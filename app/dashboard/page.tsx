import { PageContainer, Section } from "@/app/components/ui/layout/Page";
import { startServerTimer } from "@/lib/perf/server-timing";
import { getRequestAuth } from "@/lib/supabase/server";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { HomeComposer } from "./components/home/HomeComposer";
import { HomeProjects } from "./components/home/HomeProjects";
import { ModeRail } from "./components/shared/ModeCard";
import { listMyVideoHistory } from "./history/actions";
import { serverRenderedAt } from "@/lib/time/server-rendered-at";

export const dynamic = "force-dynamic";

function firstNameFromEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const letters = email.split("@")[0].replace(/[^a-zA-Z]/g, "");
  if (!letters) return null;
  return letters[0].toUpperCase() + letters.slice(1).toLowerCase();
}

export default async function DashboardPage(): Promise<React.ReactElement> {
  const timer = startServerTimer("dashboard/home");
  const { supabase, user } = await timer.step("auth", getRequestAuth);
  timer.setUser(user?.id);

  const [items, scheduled] = await timer.step("data", () => Promise.all([
    listMyVideoHistory(),
    user
      ? supabase
          .from("scheduled_posts")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("status", "scheduled")
          .gte("scheduled_at", new Date().toISOString())
      : Promise.resolve({ count: 0 }),
  ]));

  const name = firstNameFromEmail(user?.email);
  const scheduledCount = scheduled.count ?? 0;
  const initialNow = serverRenderedAt();

  return (
    <PageContainer className="gap-10">
      <section aria-labelledby="home-title" className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div className="min-w-0">
            <h1
              id="home-title"
              className="text-balance font-display text-page-title font-semibold tracking-[-0.02em] text-cv-text-primary"
            >
              Welcome back{name ? `, ${name}` : ""}
            </h1>
            <p className="mt-1 text-body-lg text-cv-text-secondary">
              What are we making today?
            </p>
          </div>
          {scheduledCount > 0 ? (
            <Link
              href="/dashboard/schedule-post"
              className="group inline-flex items-center gap-2 rounded-full border border-cv-border px-3 py-1.5 text-label text-cv-text-secondary transition-colors duration-fast ease-cv hover:border-cv-border-strong hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              <span aria-hidden className="size-1.5 rounded-full bg-cv-accent" />
              <span>
                <span className="font-mono tabular-nums text-cv-text-primary">{scheduledCount}</span>{" "}
                {scheduledCount === 1 ? "post" : "posts"} scheduled
              </span>
              <ArrowRight className="size-3.5 transition-transform duration-fast ease-cv group-hover:translate-x-0.5" aria-hidden />
            </Link>
          ) : null}
        </div>
        <HomeComposer />
      </section>

      <Section title="Start from a format" aria-label="Video formats">
        <ModeRail />
      </Section>

      <HomeProjects initialItems={items} initialNow={initialNow} />
    </PageContainer>
  );
}
