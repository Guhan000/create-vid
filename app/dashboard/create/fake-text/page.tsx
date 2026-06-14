import { redirect } from "next/navigation";

export default function FakeTextCreatePage(): React.ReactElement {
  redirect("/dashboard/create/talking-character");
}
