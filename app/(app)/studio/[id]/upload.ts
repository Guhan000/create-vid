"use client";

export const VIDEO_MAX_BYTES = 200 * 1024 * 1024;
export const VIDEO_MAX_SECONDS = 60;

/** A video file's length, read by the browser. */
export function videoSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    const done = (fn: () => void) => {
      URL.revokeObjectURL(url);
      fn();
    };
    v.onloadedmetadata = () => done(() => (Number.isFinite(v.duration) && v.duration > 0 ? resolve(v.duration) : reject(new Error("Couldn't read that video's length."))));
    v.onerror = () => done(() => reject(new Error("That video can't be played here. Try an MP4.")));
    v.src = url;
  });
}

/** Uploads one of the user's own videos (MP4 or MOV, up to 200 MB and 60 s). Throws with a message for the user. */
export async function uploadStudioVideo(file: File): Promise<{ url: string; seconds: number }> {
  const type = file.type === "video/quicktime" ? "video/quicktime" : file.type === "video/mp4" ? "video/mp4" : null;
  if (!type) throw new Error("Upload an MP4 or MOV video.");
  if (file.size > VIDEO_MAX_BYTES) throw new Error("Videos must be 200 MB or smaller.");
  const seconds = await videoSeconds(file);
  if (seconds > VIDEO_MAX_SECONDS + 0.5) throw new Error("Videos must be 60 seconds or shorter.");
  const res = await fetch(`/studio/upload?seconds=${seconds.toFixed(3)}`, { method: "PUT", headers: { "content-type": type }, body: file });
  const data = (await res.json().catch(() => null)) as { url?: string; seconds?: number; error?: string } | null;
  if (!res.ok || !data?.url) throw new Error(data?.error ?? "Couldn't upload that video.");
  return { url: data.url, seconds: data.seconds ?? seconds };
}
