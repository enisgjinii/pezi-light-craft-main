const STORE_HOSTS = new Set(["pezi.fr", "www.pezi.fr"]);

export function parentOriginFromReferrer(): string | null {
  if (typeof document === "undefined" || !document.referrer) return null;
  try {
    return new URL(document.referrer).origin;
  } catch {
    return null;
  }
}

export function trustedParentOrigin(
  allowedHosts = STORE_HOSTS,
  referrerOrigin = parentOriginFromReferrer(),
): string | null {
  if (!referrerOrigin) return null;
  try {
    const parsed = new URL(referrerOrigin);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!allowedHosts.has(parsed.hostname)) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function isTrustedNavigateUrl(url: string, allowedHosts = STORE_HOSTS): boolean {
  try {
    const parsed = new URL(
      url,
      typeof window !== "undefined" ? window.location.href : "https://pezi.fr",
    );
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    return allowedHosts.has(parsed.hostname);
  } catch {
    return false;
  }
}

export function requestParentNavigate(url: string): void {
  if (typeof window === "undefined") return;
  if (!isTrustedNavigateUrl(url)) return;
  if (window.parent && window.parent !== window) {
    const origin = trustedParentOrigin();
    if (!origin) return;
    window.parent.postMessage({ type: "pezi-navigate", url }, origin);
    return;
  }
  window.location.assign(url);
}

export function reportEmbedHeight(height: number): void {
  if (typeof window === "undefined") return;
  if (!window.parent || window.parent === window) return;
  const origin = trustedParentOrigin();
  if (!origin) return;
  window.parent.postMessage({ type: "pezi-embed-height", height }, origin);
}

export function isPeziMessage(
  data: unknown,
): data is { type: "pezi-navigate" | "pezi-embed-height"; url?: string; height?: number } {
  if (!data || typeof data !== "object") return false;
  const type = (data as { type?: unknown }).type;
  return type === "pezi-navigate" || type === "pezi-embed-height";
}
