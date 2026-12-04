import type { Metadata } from "next";
import { GearSix } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <EmptyState icon={GearSix} title="Settings" />;
}
