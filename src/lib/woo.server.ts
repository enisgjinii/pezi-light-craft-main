import { getStoreBaseUrl, purchasableCatalogId } from "@/config/catalog";
import { parseArtworkReference } from "./configurator/artworkRef";
import { sanitizeLog } from "./configurator/log";
import { sanitizeFilename, validateUpload } from "./configurator/upload";
import type { ConfigurationPayload } from "./configurator/schema";
import type { PowerType } from "@/config/product";
import type { SizeId } from "@/config/sizes";

export interface PricingLine {
  size: SizeId;
  amount: number | null;
  formatted: string | null;
}

export interface PricingResult {
  amount: number | null;
  currency: string;
  formatted: string | null;
  lines: PricingLine[];
  /** True when the public Store API could not return a catalogue total. */
  unavailable: boolean;
  reason?: string;
  /** Catalogue prices can show even before the plugin secret is configured. */
  cartIntegrationAvailable: boolean;
}

function pluginSecret(): string {
  return (process.env["PEZI_PLUGIN_SECRET"] ?? "").trim();
}

export function cartIntegrationReady(): boolean {
  return Boolean(storeBase() && pluginSecret());
}

function pluginHeaders(json = true): HeadersInit {
  const headers: Record<string, string> = {};
  if (json) headers["Content-Type"] = "application/json";
  const secret = pluginSecret();
  if (secret) headers["Authorization"] = `Bearer ${secret}`;
  return headers;
}

function storeBase(): string {
  return getStoreBaseUrl();
}

function pluginRoot(): string {
  return `${storeBase()}/wp-json/pezi/v1`;
}

function missingSecretResult(): CartSubmissionResult {
  return {
    ok: false,
    cartUrl: null,
    code: "store_not_configured",
    message:
      "Cart integration is not configured. Set PEZI_PLUGIN_SECRET on the configurator host and the WordPress plugin.",
  };
}

/**
 * Reads the authoritative price from the public WooCommerce Store API.
 * No price is ever calculated locally. Multi-panel totals sum catalog unit
 * prices; quantity discounts are applied later by WooCommerce in the cart.
 */
export async function resolvePricing(
  data: {
    powerType: PowerType;
    sizes: SizeId[];
  },
  signal?: AbortSignal,
): Promise<PricingResult> {
  const integration = cartIntegrationReady();
  if (data.sizes.length === 0) {
    return {
      amount: null,
      currency: "EUR",
      formatted: null,
      lines: [],
      unavailable: true,
      reason: "empty",
      cartIntegrationAvailable: integration,
    };
  }

  try {
    const lines = await Promise.all(
      data.sizes.map(async (size) => {
        const id = purchasableCatalogId(size, data.powerType);
        if (!id) {
          return { amount: null as number | null, currency: "EUR" };
        }
        const res = await fetch(`${storeBase()}/wp-json/wc/store/v1/products/${id}`, {
          headers: { Accept: "application/json" },
          ...(signal ? { signal } : {}),
        });
        if (!res.ok) {
          const body = sanitizeLog(await res.text());
          console.error(`Woo pricing request failed [${res.status}]: ${body}`);
          return { amount: null as number | null, currency: "EUR" };
        }
        const json = (await res.json()) as {
          prices?: { price?: string; currency_code?: string; currency_minor_unit?: number };
        };
        const minor = json.prices?.currency_minor_unit ?? 2;
        const raw = json.prices?.price;
        const amount = raw != null ? Number(raw) / 10 ** minor : null;
        return { amount, currency: json.prices?.currency_code ?? "EUR" };
      }),
    );

    const money = (value: number, currency: string) =>
      new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(value);
    const pricedLines: PricingLine[] = data.sizes.map((size, index) => {
      const line = lines[index];
      const amount = line?.amount ?? null;
      return {
        size,
        amount,
        formatted: amount != null && !Number.isNaN(amount) ? money(amount, line?.currency ?? "EUR") : null,
      };
    });

    if (lines.some((line) => line.amount == null || Number.isNaN(line.amount))) {
      return {
        amount: null,
        currency: lines.find((line) => line.currency)?.currency ?? "EUR",
        formatted: null,
        lines: pricedLines,
        unavailable: true,
        reason: "store_error",
        cartIntegrationAvailable: integration,
      };
    }

    const amount = lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);
    const currency = lines[0]?.currency ?? "EUR";
    return {
      amount,
      currency,
      formatted: money(amount, currency),
      lines: pricedLines,
      unavailable: false,
      cartIntegrationAvailable: integration,
    };
  } catch (error) {
    if (signal?.aborted) {
      return {
        amount: null,
        currency: "EUR",
        formatted: null,
        lines: [],
        unavailable: true,
        reason: "aborted",
        cartIntegrationAvailable: integration,
      };
    }
    console.error("Woo pricing request threw");
    return {
      amount: null,
      currency: "EUR",
      formatted: null,
      lines: [],
      unavailable: true,
      reason: "network",
      cartIntegrationAvailable: integration,
    };
  }
}

export interface CartSubmissionResult {
  ok: boolean;
  /** URL the customer should be sent to (usually a pezi.fr restore + cart URL) */
  cartUrl: string | null;
  message: string;
  code?: "plugin_missing" | "store_not_configured" | "rejected" | "network";
}

/**
 * Hands the full multi-panel configuration to the PEZI WordPress plugin.
 * The plugin validates, adds items to the WooCommerce cart (or issues a
 * one-time restore URL for cross-origin checkouts), and keeps personalisation
 * metadata for cart / checkout / admin. The client never sends a price.
 */
export async function submitConfiguredCartItem(
  data: ConfigurationPayload,
): Promise<CartSubmissionResult> {
  if (!storeBase()) {
    return {
      ok: false,
      cartUrl: null,
      code: "store_not_configured",
      message:
        "The store connection is not configured yet. Add the WordPress URL to enable checkout.",
    };
  }
  if (!pluginSecret()) {
    return missingSecretResult();
  }

  try {
    const res = await fetch(`${pluginRoot()}/cart/add`, {
      method: "POST",
      headers: pluginHeaders(true),
      body: JSON.stringify(data),
    });
    const text = await res.text();
    if (res.status === 404) {
      return {
        ok: false,
        cartUrl: null,
        code: "plugin_missing",
        message:
          "The PEZI configurator plugin is not installed on the store yet. Install wordpress/pezi-configurator to enable Add to Cart.",
      };
    }
    if (!res.ok) {
      console.error(`PEZI cart add failed [${res.status}]: ${sanitizeLog(text)}`);
      return {
        ok: false,
        cartUrl: null,
        code: "rejected",
        message: userFacingStoreMessage(res.status, text),
      };
    }
    const json = JSON.parse(text) as {
      ok?: boolean;
      cartUrl?: string;
      restoreUrl?: string;
      message?: string;
    };
    const cartUrl = json.restoreUrl || json.cartUrl || `${storeBase()}/cart/`;
    return {
      ok: json.ok !== false,
      cartUrl,
      message: json.message || "Added to your cart.",
    };
  } catch (error) {
    console.error("PEZI cart add threw");
    return {
      ok: false,
      cartUrl: null,
      code: "network",
      message: "Could not reach the store. Please try again.",
    };
  }
}

function userFacingStoreMessage(status: number, body: string): string {
  try {
    const json = JSON.parse(body) as { message?: string; code?: string };
    if (json.code === "rest_no_route") {
      return "The PEZI configurator plugin is not installed on the store yet. Install wordpress/pezi-configurator to enable Add to Cart.";
    }
    if (json.code === "pezi_misconfigured") {
      return "Cart integration is not configured on the store yet.";
    }
    if (
      json.message &&
      json.message.length < 180 &&
      !/nonce|secret|key|token/i.test(json.message)
    ) {
      return json.message;
    }
  } catch {
    /* use generic copy */
  }
  if (status === 401 || status === 403) {
    return "The store rejected this configuration. Check the configurator plugin secret and try again.";
  }
  return `The store rejected this configuration (${status}). Please try again.`;
}

export interface ArtworkStoreResult {
  ok: boolean;
  reference: string | null;
  filename: string | null;
  message: string;
}

/**
 * Server-side validation + hand-off of the original customer file to the PEZI
 * plugin (preferred) so the artwork survives into the order.
 */
export async function storeArtwork(
  file: File,
  previousReference?: string | null,
): Promise<ArtworkStoreResult> {
  const filename = sanitizeFilename(file.name);
  const validation = validateUpload({ name: filename, type: file.type, size: file.size });
  if (!validation.ok) {
    return { ok: false, reference: null, filename: null, message: validation.error! };
  }

  if (!storeBase()) {
    return {
      ok: false,
      reference: null,
      filename,
      message: "Artwork storage is not connected yet. Add the WordPress URL to enable it.",
    };
  }
  if (!pluginSecret()) {
    return {
      ok: false,
      reference: null,
      filename,
      message: "Artwork storage needs PEZI_PLUGIN_SECRET on the configurator host.",
    };
  }

  try {
    const form = new FormData();
    form.append("file", file, filename);
    if (previousReference && parseArtworkReference(previousReference)) {
      form.append("replace", previousReference);
    }
    const res = await fetch(`${pluginRoot()}/artwork`, {
      method: "POST",
      headers: pluginHeaders(false),
      body: form,
    });
    const text = await res.text();
    if (res.status === 404) {
      return {
        ok: false,
        reference: null,
        filename,
        message:
          "Artwork storage needs the PEZI configurator plugin on the WordPress site. The original file was not stored.",
      };
    }
    if (!res.ok) {
      console.error(`Artwork upload failed [${res.status}]: ${sanitizeLog(text)}`);
      return {
        ok: false,
        reference: null,
        filename,
        message: `Upload was rejected by the store (${res.status}).`,
      };
    }
    const json = JSON.parse(text) as {
      ok?: boolean;
      reference?: string;
      filename?: string;
      message?: string;
    };
    const reference = json.reference ?? null;
    if (reference && !parseArtworkReference(reference)) {
      return {
        ok: false,
        reference: null,
        filename,
        message: "The store returned an invalid artwork reference.",
      };
    }
    return {
      ok: json.ok !== false,
      reference,
      filename: json.filename ?? filename,
      message: json.message || "Artwork uploaded.",
    };
  } catch (error) {
    console.error("Artwork upload threw");
    return { ok: false, reference: null, filename, message: "Upload failed. Please try again." };
  }
}
