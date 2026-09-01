import type { Language } from "./i18n";
import type { CopyOverrides } from "./i18n-overrides";
import { getStoreBaseUrl } from "@/config/catalog";
import { sanitizeLog } from "./configurator/log";

export interface PublishedCopyBundle {
  ok: boolean;
  version: number;
  updatedAt: string | null;
  updatedBy: string | null;
  languages: Partial<Record<Language, CopyOverrides>>;
}

export interface CopyMutationResult {
  ok: boolean;
  version: number;
  updatedAt: string | null;
  message: string;
  code?: "store_not_configured" | "plugin_missing" | "conflict" | "network" | "rejected";
  current?: PublishedCopyBundle;
}

function pluginSecret(): string {
  return (process.env["PEZI_PLUGIN_SECRET"] ?? "").trim();
}

function storeBase(): string {
  return getStoreBaseUrl();
}

function pluginRoot(): string {
  return `${storeBase()}/wp-json/pezi/v1`;
}

function pluginHeaders(json = true): HeadersInit {
  const headers: Record<string, string> = {};
  if (json) headers["Content-Type"] = "application/json";
  const secret = pluginSecret();
  if (secret) headers["Authorization"] = `Bearer ${secret}`;
  return headers;
}

export function copyPublishReady(): boolean {
  return Boolean(storeBase() && pluginSecret());
}

function parseBundle(json: unknown): PublishedCopyBundle {
  const payload = json as {
    ok?: boolean;
    version?: number;
    updatedAt?: string;
    updatedBy?: string;
    languages?: Partial<Record<Language, CopyOverrides>>;
  };
  return {
    ok: payload.ok !== false,
    version: payload.version ?? 0,
    updatedAt: payload.updatedAt ?? null,
    updatedBy: payload.updatedBy ?? null,
    languages: payload.languages ?? {},
  };
}

/** Public read — no secret required. */
export async function fetchPublishedCopy(signal?: AbortSignal): Promise<PublishedCopyBundle> {
  if (!storeBase()) {
    return { ok: false, version: 0, updatedAt: null, updatedBy: null, languages: {} };
  }
  try {
    const res = await fetch(`${pluginRoot()}/copy`, {
      headers: { Accept: "application/json" },
      ...(signal ? { signal } : {}),
    });
    if (res.status === 404) {
      return { ok: false, version: 0, updatedAt: null, updatedBy: null, languages: {} };
    }
    if (!res.ok) {
      console.error(`Copy fetch failed [${res.status}]: ${sanitizeLog(await res.text())}`);
      return { ok: false, version: 0, updatedAt: null, updatedBy: null, languages: {} };
    }
    return parseBundle(await res.json());
  } catch (error) {
    if (signal?.aborted) {
      return { ok: false, version: 0, updatedAt: null, updatedBy: null, languages: {} };
    }
    console.error("Copy fetch threw");
    return { ok: false, version: 0, updatedAt: null, updatedBy: null, languages: {} };
  }
}

export async function publishCopyToStore(data: {
  language: Language;
  overrides: CopyOverrides;
  expectedVersion?: number;
}): Promise<CopyMutationResult> {
  if (!storeBase()) {
    return {
      ok: false,
      version: 0,
      updatedAt: null,
      message: "WordPress store URL is not configured.",
      code: "store_not_configured",
    };
  }
  if (!pluginSecret()) {
    return {
      ok: false,
      version: 0,
      updatedAt: null,
      message: "Publish needs PEZI_PLUGIN_SECRET on the configurator host.",
      code: "store_not_configured",
    };
  }

  try {
    const res = await fetch(`${pluginRoot()}/copy`, {
      method: "POST",
      headers: pluginHeaders(true),
      body: JSON.stringify(data),
    });
    const text = await res.text();
    if (res.status === 404) {
      return {
        ok: false,
        version: 0,
        updatedAt: null,
        message: "Install the PEZI plugin on WordPress to publish copy.",
        code: "plugin_missing",
      };
    }
    if (res.status === 409) {
      let current: PublishedCopyBundle | undefined;
      try {
        const json = JSON.parse(text) as { data?: { current?: unknown } };
        if (json.data?.current) current = parseBundle(json.data.current);
      } catch {
        /* ignore */
      }
      const result: CopyMutationResult = {
        ok: false,
        version: current?.version ?? 0,
        updatedAt: current?.updatedAt ?? null,
        message: "Someone else published newer copy. Refresh and try again.",
        code: "conflict",
      };
      if (current) result.current = current;
      return result;
    }
    if (!res.ok) {
      console.error(`Copy publish failed [${res.status}]: ${sanitizeLog(text)}`);
      return {
        ok: false,
        version: 0,
        updatedAt: null,
        message: `Publish rejected (${res.status}).`,
        code: "rejected",
      };
    }
    const json = JSON.parse(text) as { version?: number; updatedAt?: string; message?: string };
    return {
      ok: true,
      version: json.version ?? 0,
      updatedAt: json.updatedAt ?? null,
      message: "Published for all visitors.",
    };
  } catch {
    console.error("Copy publish threw");
    return {
      ok: false,
      version: 0,
      updatedAt: null,
      message: "Could not reach WordPress.",
      code: "network",
    };
  }
}

export async function revertPublishedCopy(data: {
  language?: Language;
  expectedVersion?: number;
}): Promise<CopyMutationResult> {
  if (!copyPublishReady()) {
    return {
      ok: false,
      version: 0,
      updatedAt: null,
      message: "Publish is not configured.",
      code: "store_not_configured",
    };
  }
  try {
    const res = await fetch(`${pluginRoot()}/copy`, {
      method: "DELETE",
      headers: pluginHeaders(true),
      body: JSON.stringify(data),
    });
    const text = await res.text();
    if (!res.ok) {
      console.error(`Copy revert failed [${res.status}]: ${sanitizeLog(text)}`);
      return {
        ok: false,
        version: 0,
        updatedAt: null,
        message: `Revert rejected (${res.status}).`,
        code: "rejected",
      };
    }
    const json = JSON.parse(text) as { version?: number; updatedAt?: string };
    return {
      ok: true,
      version: json.version ?? 0,
      updatedAt: json.updatedAt ?? null,
      message: "Published copy reverted.",
    };
  } catch {
    return {
      ok: false,
      version: 0,
      updatedAt: null,
      message: "Could not reach WordPress.",
      code: "network",
    };
  }
}
