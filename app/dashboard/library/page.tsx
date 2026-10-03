import { redirect } from "next/navigation";

/** Library was merged into Projects (redesign v2). Kept so old links still work. */
export default function DashboardLibraryPage(): never {
  redirect("/dashboard/history");
}
