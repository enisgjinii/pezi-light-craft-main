import { WOO } from "@/config/product";
import { sanitizeFilename, validateUpload } from "./configurator/upload";
import type { ConfigurationInput } from "./woo.functions";

export interface PricingResult {
  amount: number | null;
  currency: string;
  formatted: string | null;
  /** True when the store could not be reached / is not configured yet */
  unavailable: boolean;
  reason?: string;
}

const storeConfigured = () => Boolean(WOO.baseUrl && WOO.productId);

function wooHeaders(): HeadersInit {
  const key = process.env["WOO_CONSUMER_KEY"];
  const secret = process.env["WOO_CONSUMER_SECRET"];
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (key && secret) {
    headers["Authorization"] = `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`;
  }
  return headers;
}

/**
 * Reads the authoritative price from the WooCommerce Store API for the
 * variation mapped to the selected size. No price is ever calculated locally:
 * if the store is unreachable or not configured, we report it as unavailable.
 */
export async function resolvePricing(
  data: Pick<ConfigurationInput, "size" | "powerType">,
): Promise<PricingResult> {
  if (!storeConfigured()) {
    return {
      amount: null,
      currency: "EUR",
      formatted: null,
      unavailable: true,
      reason: "store_not_configured",
    };
  }

  const variationId = WOO.variationBySize[data.size];
  const id = variationId ?? WOO.productId;

  try {
    const res = await fetch(`${WOO.baseUrl}/wp-json/wc/store/v1/products/${id}`, {
      headers: wooHeaders(),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error(`Woo pricing request failed [${res.status}]: ${body}`);
      return {
        amount: null,
        currency: "EUR",
        formatted: null,
        unavailable: true,
        reason: `store_error_${res.status}`,
      };
    }
    const json = (await res.json()) as {
      prices?: { price?: string; currency_code?: string; currency_minor_unit?: number };
    };
    const minor = json.prices?.currency_minor_unit ?? 2;
    const raw = json.prices?.price;
    const amount = raw != null ? Number(raw) / 10 ** minor : null;
    const currency = json.prices?.currency_code ?? "EUR";
    return {
      amount,
      currency,
      formatted:
        amount == null
          ? null
          : new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(amount),
      unavailable: amount == null,
    };
  } catch (error) {
    console.error("Woo pricing request threw", error);
    return { amount: null, currency: "EUR", formatted: null, unavailable: true, reason: "network" };
  }
}

export interface CartSubmissionResult {
  ok: boolean;
  /** URL the customer should be sent to (WooCommerce cart) */
  cartUrl: string | null;
  message: string;
}

/**
 * Posts the configuration to WooCommerce. The payload carries only the
 * configuration selections and the server-side artwork reference — never a
 * price — so WooCommerce remains the single source of truth for the amount.
 */
export async function submitConfiguredCartItem(
  data: ConfigurationInput,
): Promise<CartSubmissionResult> {
  if (!storeConfigured()) {
    return {
      ok: false,
      cartUrl: null,
      message:
        "The store connection is not configured yet. Add the WordPress URL, product id and API credentials to enable checkout.",
    };
  }

  const variationId = WOO.variationBySize[data.size];
  const body = {
    id: variationId ?? WOO.productId,
    quantity: 1,
    variation: [{ attribute: "size", value: data.size }],
    // Human readable + structured metadata for cart, checkout and order admin.
    cart_item_data: {
      pezi_configuration_id: data.configurationId,
      pezi_country: data.country,
      pezi_size: data.size,
      pezi_power: data.powerType,
      pezi_text: data.customText,
      pezi_font_scale: data.fontScale,
      pezi_artwork_ref: data.artworkReference,
      pezi_artwork_name: data.artworkFilename,
    },
  };

  try {
    const res = await fetch(`${WOO.baseUrl}/wp-json/wc/store/v1/cart/add-item`, {
      method: "POST",
      headers: wooHeaders(),
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) {
      console.error(`Woo add-to-cart failed [${res.status}]: ${text}`);
      return {
        ok: false,
        cartUrl: null,
        message: `The store rejected this configuration (${res.status}). Please try again.`,
      };
    }
    return { ok: true, cartUrl: `${WOO.baseUrl}/cart/`, message: "Added to your cart." };
  } catch (error) {
    console.error("Woo add-to-cart threw", error);
    return { ok: false, cartUrl: null, message: "Could not reach the store. Please try again." };
  }
}

export interface ArtworkStoreResult {
  ok: boolean;
  reference: string | null;
  filename: string | null;
  message: string;
}

/**
 * Server-side validation + hand-off of the original customer file to the
 * WordPress media library, so the artwork survives into the order.
 */
export async function storeArtwork(file: File): Promise<ArtworkStoreResult> {
  const filename = sanitizeFilename(file.name);
  const validation = validateUpload({ name: filename, type: file.type, size: file.size });
  if (!validation.ok) {
    return { ok: false, reference: null, filename: null, message: validation.error! };
  }

  if (!WOO.baseUrl) {
    return {
      ok: false,
      reference: null,
      filename,
      message:
        "Artwork storage is not connected yet. Add the WordPress URL and upload credentials to enable it.",
    };
  }

  try {
    const res = await fetch(`${WOO.baseUrl}/wp-json/wp/v2/media`, {
      method: "POST",
      headers: {
        ...wooHeaders(),
        "Content-Type": file.type,
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
      body: await file.arrayBuffer(),
    });
    const text = await res.text();
    if (!res.ok) {
      console.error(`Artwork upload failed [${res.status}]: ${text}`);
      return {
        ok: false,
        reference: null,
        filename,
        message: `Upload was rejected by the store (${res.status}).`,
      };
    }
    const json = JSON.parse(text) as { id?: number; source_url?: string };
    return {
      ok: true,
      reference: json.source_url ?? (json.id != null ? String(json.id) : null),
      filename,
      message: "Artwork uploaded.",
    };
  } catch (error) {
    console.error("Artwork upload threw", error);
    return { ok: false, reference: null, filename, message: "Upload failed. Please try again." };
  }
}
