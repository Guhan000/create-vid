import { SchedulePostDashboard } from "./SchedulePostDashboard";
import { getSchedulePageData } from "./actions";

function connectionNotice(connect?: string, reason?: string): string | null {
  if (connect === "youtube_ok" || connect === "ok") return "YouTube account connected.";
  if (connect === "instagram_ok") return "Instagram account connected.";
  if (connect === "tiktok_ok") return "TikTok account connected.";
  if (connect === "disabled") return "That platform is not enabled for your account yet.";
  if (connect === "failed") return reason ? `Connection failed: ${reason}` : "Could not connect the account.";
  return null;
}

export default async function SchedulePostPage({
  searchParams,
}: {
  searchParams: Promise<{ connect?: string; reason?: string }>;
}): Promise<React.ReactElement> {
  const data = await getSchedulePageData();
  const params = await searchParams;
  return <SchedulePostDashboard initialData={data} initialNotice={connectionNotice(params.connect, params.reason)} />;
}
