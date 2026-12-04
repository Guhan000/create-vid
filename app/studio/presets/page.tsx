import type { Metadata } from "next";
import { MagicWand } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";

export const metadata: Metadata = { title: "Presets" };

export default function Page() {
  return <EmptyState icon={MagicWand} title="Presets" />;
}
