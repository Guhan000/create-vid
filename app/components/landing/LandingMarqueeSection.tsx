import "server-only";

import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { getR2S3Client } from "@/lib/r2/client";
import { publicObjectUrl } from "@/lib/r2/public-url";
import { LandingMarquee } from "./LandingMarquee";

const SAMPLE_PREFIX = "assets/landing-sample/";

async function listLandingSamples(): Promise<{ url: string; label: string }[]> {
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const publicBase = process.env.R2_PUBLIC_BASE_URL?.trim();
  if (!bucket || !publicBase) {
    throw new Error("R2 landing sample storage is not configured.");
  }

  const keys: string[] = [];
  const client = getR2S3Client();
  let continuationToken: string | undefined;

  do {
    const response = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: SAMPLE_PREFIX,
        ContinuationToken: continuationToken,
      }),
    );

    for (const item of response.Contents ?? []) {
      const key = item.Key;
      if (
        key?.startsWith(SAMPLE_PREFIX) &&
        !key.slice(SAMPLE_PREFIX.length).includes("/") &&
        key.toLowerCase().endsWith(".mp4")
      ) {
        keys.push(key);
      }
    }

    continuationToken = response.IsTruncated
      ? response.NextContinuationToken
      : undefined;
  } while (continuationToken);

  return keys.sort((a, b) => a.localeCompare(b)).map((key) => ({
    url: publicObjectUrl(publicBase, key),
    label: `${key.slice(SAMPLE_PREFIX.length).replace(/\.mp4$/i, "").replace(/[-_]+/g, " ")} video sample`,
  }));
}

export async function LandingMarqueeSection(): Promise<React.ReactElement | null> {
  let videos: { url: string; label: string }[];
  try {
    videos = await listLandingSamples();
  } catch (error) {
    console.error("Failed to load landing sample videos from R2:", error);
    return null;
  }

  return videos.length > 0 ? <LandingMarquee videos={videos} /> : null;
}
