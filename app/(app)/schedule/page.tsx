import type { Metadata } from "next";
import { CalendarDots } from "@phosphor-icons/react/dist/ssr";
import { EmptyState } from "../_components/EmptyState";

export const metadata: Metadata = { title: "Schedule" };

export default function Page() {
  return <EmptyState icon={CalendarDots} title="Schedule" line="Connect your channels and plan posts across the week." />;
}
