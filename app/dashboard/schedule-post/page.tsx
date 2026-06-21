import { SchedulePostDashboard } from "./SchedulePostDashboard";
import { getSchedulePageData } from "./actions";

export default async function SchedulePostPage(): Promise<React.ReactElement> {
  const data = await getSchedulePageData();
  return <SchedulePostDashboard initialData={data} />;
}
