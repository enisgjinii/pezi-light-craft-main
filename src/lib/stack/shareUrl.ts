import type { SerializedConfig } from "@/store/stack";

/** URL-safe base64 so a whole configuration travels in one query parameter. */
export function encodeConfig(config: SerializedConfig): string {
  const json = JSON.stringify(config);
  const base64 = btoa(unescape(encodeURIComponent(json)));
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeConfig(value: string): SerializedConfig | null {
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(escape(atob(padded)));
    const parsed = JSON.parse(json) as SerializedConfig;
    return Array.isArray(parsed?.p) ? parsed : null;
  } catch {
    return null;
  }
}

export function buildShareUrl(config: SerializedConfig): string {
  const url = new URL(window.location.href);
  url.searchParams.set("c", encodeConfig(config));
  return url.toString();
}
