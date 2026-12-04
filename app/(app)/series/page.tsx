import type { Metadata } from "next";
import { FilmStrip } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";

export const metadata: Metadata = { title: "Series" };

export default function Page() {
  return <EmptyState icon={FilmStrip} title="Series & Film" line="Multi-episode stories and long films with the same characters in every scene." action={{ href: "/home", label: "Start a story" }} />;
}
