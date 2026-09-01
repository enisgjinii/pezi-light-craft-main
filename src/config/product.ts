import { getDefaultProductId, getStoreBaseUrl } from "./catalog";
import type { CountryId } from "./countryThemes";
import type { SizeId } from "./sizes";

/**
 * Commerce configuration. Product / variation ids are store data (see catalog.ts).
 * Prices are always resolved by WooCommerce server-side — never by the browser.
 */
export const WOO = {
  /** Base URL of the WordPress site hosting the store. */
  baseUrl: getStoreBaseUrl(),
  /** Fallback product id of "Lightboxe personnalisée grande" on pezi.fr */
  productId: getDefaultProductId(),
};

export type PowerType = "battery" | "plug";
export type EnvironmentMode = "day" | "night";

export const POWER_OPTIONS: { id: PowerType; label: string; hint: string }[] = [
  { id: "battery", label: "Portable", hint: "USB-C rechargeable, cordless" },
  { id: "plug", label: "Plug-in", hint: "Mains cable included" },
];

/**
 * Personalisation limits — technical safety only.
 * `maxCharacters` is high enough that it does not interfere with a sentence,
 * a few lines, or a place name; it is not a commercial word-count.
 */
export const TEXT_LIMITS = {
  maxCharacters: 500,
  /** Commercial face length shown in the panel editor (x/40). */
  maxFaceCharacters: 40,
  maxLines: 12,
  minFontScale: 0.6,
  maxFontScale: 1.6,
  defaultFontScale: 1,
};

/**
 * How far the customer may scale their logo relative to the contain-fit size.
 * 1 is the largest size that fits the printable area whole; above that the
 * artwork is allowed to bleed towards the face edges.
 */
export const ARTWORK_LIMITS = {
  minScale: 0.5,
  maxScale: 2,
  defaultScale: 1,
  step: 0.05,
};

export const UPLOAD_LIMITS = {
  maxBytes: 20 * 1024 * 1024,
  /** Raster images must meet this on the longest side (PNG/JPG). SVG/PDF are exempt. */
  minLongestSidePx: 1500,
  acceptedMime: ["image/jpeg", "image/png", "image/svg+xml", "application/pdf"] as const,
  acceptedExtensions: [".jpg", ".jpeg", ".png", ".svg", ".pdf"] as const,
};

/** Logo personalisation surcharge by commercial size (EUR). Mega is included. */
export const LOGO_SURCHARGE_EUR: Partial<Record<SizeId, number>> = {
  s35: 15,
  s120: 0,
};

/** Sizes that accept a customer logo upload. */
export const LOGO_UPLOAD_SIZES: readonly SizeId[] = ["s35", "s120"];

export const DEFAULTS = {
  country: "france" as CountryId,
  size: "s35" as SizeId,
  environmentMode: "day" as EnvironmentMode,
  lightEnabled: false,
  powerType: "plug" as PowerType,
  customText: "PEZI",
};

export { getStoreBaseUrl };
