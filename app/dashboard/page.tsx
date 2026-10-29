import { PageContainer, PageHeader, Section } from "@/app/components/ui/layout/Page";
import { startServerTimer } from "@/lib/perf/server-timing";
import { getRequestAuth } from "@/lib/supabase/server";
import { HomeProjects } from "./components/home/HomeProjects";
import { ModeGrid } from "./components/shared/ModeCard";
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
  const description =
    scheduledCount > 0
      ? `${scheduledCount} ${scheduledCount === 1 ? "post is" : "posts are"} scheduled to publish.`
      : "Pick a format to start a new video.";
  const initialNow = serverRenderedAt();

  return (
    <PageContainer>
      <PageHeader title={`Welcome back${name ? `, ${name}` : ""}`} description={description} />
      <Section title="Start a video" aria-label="Video formats">
        <ModeGrid />
      </Section>
      <HomeProjects initialItems={items} initialNow={initialNow} />
    </PageContainer>
  );
}
