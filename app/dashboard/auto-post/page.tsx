import { redirect } from "next/navigation";

export default function AutoPostPage(): never {
  redirect("/dashboard/schedule-post");
}
