const DEFAULT_DASHBOARD_ASSET_BASE_URL = "https://media.creatvid.com/assets";

export function dashboardAssetUrl(objectPath: string): string {
  const base = (
    process.env.NEXT_PUBLIC_DASHBOARD_ASSET_BASE_URL ??
    DEFAULT_DASHBOARD_ASSET_BASE_URL
  )
    .trim()
    .replace(/\/$/, "");

  const path = objectPath
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${base}/${path}`;
}
