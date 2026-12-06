/** R2 keys → public URLs under the media bucket's base URL (https URLs pass through). */
export function mediaUrl(base: string, ref: string): string {
  return /^https:\/\//.test(ref) ? ref : `${base.replace(/\/$/, "")}/${ref.replace(/^\//, "")}`;
}
