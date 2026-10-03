import { PageContainer, PageHeader } from "@/app/components/ui/layout/Page";
import type { Metadata } from "next";
import { listMyVideoHistory } from "./actions";
import { ProjectsView } from "./ProjectsView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Projects — CreatVid",
};

export default async function ProjectsPage(): Promise<React.ReactElement> {
  const items = await listMyVideoHistory();

  return (
    <PageContainer>
      <PageHeader
        title="Projects"
        description="Every video you've generated. Videos that are still generating update live."
      />
      <ProjectsView initialItems={items} />
    </PageContainer>
  );
}
