import type { Metadata } from "next";
import { FilmSlate } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";

export const metadata: Metadata = { title: "Studio" };

/** Reserved for the timeline editor (scenes, captions, voice, music). */
export default function Page() {
  return <EmptyState icon={FilmSlate} title="Studio" line="Edit any video on a timeline: scenes, captions, voice and music. Opens from your library once it's ready." action={{ href: "/library", label: "Open library" }} />;
}
