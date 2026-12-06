/** Uploads one image to the user's Studio uploads (R1a · A6). Throws with a message for the user. */
export async function uploadStudioImage(file: File): Promise<{ key: string; url: string }> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/studio/uploads", { method: "POST", body });
  const data = (await res.json().catch(() => null)) as { key?: string; url?: string; error?: string } | null;
  if (!res.ok || !data?.key || !data.url) throw new Error(data?.error ?? "Couldn't upload that image.");
  return { key: data.key, url: data.url };
}
