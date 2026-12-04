import type { Metadata } from "next";
import { FilmStrip } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";

export const metadata: Metadata = { title: "Series" };

export default function Page() {
  return <EmptyState icon={FilmStrip} title="Series" />;
}
