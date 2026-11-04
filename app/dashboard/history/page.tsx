import { PageContainer, PageHeader } from "@/app/components/ui/layout/Page";
import type { Metadata } from "next";
import { listMyVideoHistory } from "./actions";
import { ProjectsView } from "./ProjectsView";
import { serverRenderedAt } from "@/lib/time/server-rendered-at";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Projects - CreatVid",
};

export default async function ProjectsPage(): Promise<React.ReactElement> {
  const items = await listMyVideoHistory();
  const initialNow = serverRenderedAt();

  return (
    <PageContainer>
      <PageHeader
        className="relative z-header bg-cv-bg-deep"
        title="Projects"
        description="Every video you've made. Anything still generating updates live."
      />
      <ProjectsView initialItems={items} initialNow={initialNow} />
    </PageContainer>
  );
}
