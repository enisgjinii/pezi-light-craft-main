import type { SizeId } from "./sizes";

type PowerType = "battery" | "plug";

/**
 * Live pezi.fr catalogue, inspected from the public WooCommerce Store API
 * (`GET https://pezi.fr/wp-json/wc/store/v1/products`) on 2026-08-17.
 *
 * Size is a distinct product, not a variation of one SKU:
 *  - 25 cm → Lightboxe Moyenne personnalisée
 *  - 35 cm → Lightboxe Grande personnalisée (the current product page)
 *  - 120 cm → Lightboxe Mega (simple product, no power variation)
 *
 * Power is the "Alimentation" variation on the moyenne/grande products:
 *  - battery → Portable
 *  - plug → À brancher
 *
 * Mega (120 cm) is a simple product without an Alimentation variation on pezi.fr
 * as of the 17 Aug 2026 inspection. Do not invent a Mega power SKU. Power is
 * still stored as order metadata. EXTERNAL BUSINESS CONFIRMATION REQUIRED if
 * Mega should later become a variable product.
 */
export const POWER_ATTRIBUTE = {
  name: "Alimentation",
  battery: "Portable",
  plug: "À brancher",
} as const;

export interface CatalogTarget {
  /** WooCommerce parent product id */
  productId: number | null;
  /** Variation id when the store defines one for this size + power */
  variationId: number | null;
  attribute?: { name: string; value: string };
}

interface SizeCatalog {
  productId: number | null;
  productIdEnv: string;
  variations: Record<PowerType, { id: number | null; env: string; fallbackEnv: string }>;
}

const INSPECTED: Record<SizeId, SizeCatalog> = {
  s25: {
    productId: 11215,
    productIdEnv: "WOO_PRODUCT_S25_ID",
    variations: {
      battery: {
        id: 11428,
        env: "WOO_VARIATION_S25_BATTERY_ID",
        fallbackEnv: "WOO_VARIATION_S25_ID",
      },
      plug: { id: 11429, env: "WOO_VARIATION_S25_PLUG_ID", fallbackEnv: "WOO_VARIATION_S25_ID" },
    },
  },
  s35: {
    productId: 11528,
    productIdEnv: "WOO_PRODUCT_S35_ID",
    variations: {
      battery: {
        id: 11529,
        env: "WOO_VARIATION_S35_BATTERY_ID",
        fallbackEnv: "WOO_VARIATION_S35_ID",
      },
      plug: { id: 11530, env: "WOO_VARIATION_S35_PLUG_ID", fallbackEnv: "WOO_VARIATION_S35_ID" },
    },
  },
  s120: {
    productId: 11611,
    productIdEnv: "WOO_PRODUCT_S120_ID",
    variations: {
      battery: {
        id: null,
        env: "WOO_VARIATION_S120_BATTERY_ID",
        fallbackEnv: "WOO_VARIATION_S120_ID",
      },
      plug: { id: null, env: "WOO_VARIATION_S120_PLUG_ID", fallbackEnv: "WOO_VARIATION_S120_ID" },
    },
  },
};

function readPositiveInteger(name: string): number | null {
  const raw = typeof process !== "undefined" ? process.env?.[name] : undefined;
  if (!raw) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** Store origin. Defaults to the client shop; override in deployment if needed. */
export function getStoreBaseUrl(): string {
  const raw = typeof process !== "undefined" ? process.env?.["WOO_BASE_URL"] : undefined;
  const value = (raw || "https://pezi.fr").trim().replace(/\/+$/, "");
  return value;
}

export function resolveCatalogTarget(size: SizeId, powerType: PowerType): CatalogTarget {
  const row = INSPECTED[size];
  const productId =
    readPositiveInteger(row.productIdEnv) ??
    (size === "s35" ? readPositiveInteger("WOO_PRODUCT_ID") : null) ??
    row.productId;
  const power = row.variations[powerType];
  const variationId =
    readPositiveInteger(power.env) ?? readPositiveInteger(power.fallbackEnv) ?? power.id;
  if (variationId != null) {
    return {
      productId,
      variationId,
      attribute: { name: POWER_ATTRIBUTE.name, value: POWER_ATTRIBUTE[powerType] },
    };
  }
  return { productId, variationId };
}

/** True when the live catalogue defines an Alimentation variation for this size. */
export function catalogHasPowerVariation(size: SizeId): boolean {
  return (
    resolveCatalogTarget(size, "battery").variationId != null ||
    resolveCatalogTarget(size, "plug").variationId != null
  );
}

/**
 * Id the cart / price request should buy: Portable/À brancher variation when
 * it exists, otherwise the simple product (Mega 120 has no power SKU).
 */
export function purchasableCatalogId(size: SizeId, powerType: PowerType): number | null {
  const target = resolveCatalogTarget(size, powerType);
  return target.variationId ?? target.productId;
}

export function getDefaultProductId(): number | null {
  return readPositiveInteger("WOO_PRODUCT_ID") ?? INSPECTED.s35.productId;
}
