import type { CountryId } from "./countryThemes";
import type { SizeId } from "./sizes";

/**
 * Commerce configuration. Everything here is store data, not invented values.
 * `WOO_PRODUCT_ID` / variation ids must be filled in from the client's store;
 * prices are always resolved by WooCommerce server-side (see woo.functions.ts).
 */
export const WOO = {
  /** Base URL of the WordPress site hosting the store. */
  baseUrl: (typeof process !== "undefined" && process.env?.["WOO_BASE_URL"]) || "",
  /** Product id of "Lightboxe personnalisée grande" on pezi.fr */
  productId: readPositiveInteger("WOO_PRODUCT_ID"),
  /** Maps a configurator size to a WooCommerce variation id (store-owned). */
  variationBySize: {
    s25: readPositiveInteger("WOO_VARIATION_S25_ID"),
    s35: readPositiveInteger("WOO_VARIATION_S35_ID"),
    s120: readPositiveInteger("WOO_VARIATION_S120_ID"),
  } as Record<SizeId, number | null>,
  /** Add-on slugs whose price is resolved by the store, never by the client. */
  addonSlugs: {
    power_plug: "power-plug",
    power_battery: "power-battery",
    artwork_upload: "artwork-upload",
  },
};

function readPositiveInteger(name: string): number | null {
  const raw = typeof process !== "undefined" ? process.env?.[name] : undefined;
  if (!raw) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export type PowerType = "battery" | "plug";
export type EnvironmentMode = "day" | "night";

export const POWER_OPTIONS: { id: PowerType; label: string; hint: string }[] = [
  { id: "battery", label: "Battery", hint: "Cordless, no visible cable" },
  { id: "plug", label: "Plug-in", hint: "Mains cable included" },
];

/** Personalisation limits — centralised so business rules stay in one place. */
export const TEXT_LIMITS = {
  maxCharacters: 120,
  maxLines: 6,
  minFontScale: 0.5,
  maxFontScale: 1.6,
  defaultFontScale: 1,
};

export const UPLOAD_LIMITS = {
  maxBytes: 15 * 1024 * 1024,
  acceptedMime: ["image/jpeg", "image/png", "application/pdf"] as const,
  acceptedExtensions: [".jpg", ".jpeg", ".png", ".pdf"] as const,
};

export const DEFAULTS = {
  country: "germany" as CountryId,
  size: "s35" as SizeId,
  environmentMode: "day" as EnvironmentMode,
  lightEnabled: true,
  powerType: "plug" as PowerType,
  customText: "PEZI",
};
