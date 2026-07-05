import { LibraryHome } from "../components/library/LibraryHome";
import { listMyVideoHistory } from "../history/actions";
import { getCreditAccount } from "@/lib/billing/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardLibraryPage(): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [items, account] = await Promise.all([
    listMyVideoHistory(),
    user ? getCreditAccount(supabase, user.id) : Promise.resolve(null),
  ]);

  return (
    <LibraryHome
      credits={account?.balance ?? 0}
      items={items}
    />
  );
}
