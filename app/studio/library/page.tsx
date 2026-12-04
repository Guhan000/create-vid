import type { Metadata } from "next";
import { SquaresFour } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";

export const metadata: Metadata = { title: "Library" };

export default function Page() {
  return <EmptyState icon={SquaresFour} title="Library" />;
}
