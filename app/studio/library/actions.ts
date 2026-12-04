"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/** Removes one of the signed-in user's videos from the Library. */
export async function deleteLibraryVideo(id: string): Promise<void> {
  const [{ requireStudioUser }, { getStudioD1 }, { userDb }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/db"),
  ]);
  const user = await requireStudioUser("/studio/library");
  await userDb(await getStudioD1(), user.id).legacyVideos.remove(id);
  revalidatePath("/studio/library");
  revalidatePath("/studio");
  redirect("/studio/library");
}
