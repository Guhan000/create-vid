/**
 * Build R2 object keys for a video generation. Every asset for one generation
 * lives under `generations/{userId}/{generationId}/...` so the DB row id and
 * the storage prefix line up — easy to clean up, easy to debug.
 */
export function buildGenerationAssetKey(params: {
  userId: string;
  generationId: string;
  filename: string;
}): string {
  return `generations/${params.userId}/${params.generationId}/${params.filename}`;
}
