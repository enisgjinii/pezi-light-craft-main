import { COUNTRY_THEMES } from "@/config/countryThemes";
import { SIZES } from "@/config/sizes";
import type { ConfiguratorState, ConfiguratorPanel } from "@/store/configurator";
import { normalizeText } from "./textLayout";

export interface CartPayload {
  /** Unique per personalisation so two different configs never merge in cart */
  configurationId: string;
  size: string;
  country: string;
  powerType: string;
  customText: string;
  fontScale: number;
  artworkReference: string | null;
  artworkFilename: string | null;
  /** Human readable lines rendered in cart / checkout / order admin */
  display: { label: string; value: string }[];
  panels: Pick<ConfiguratorPanel, "id" | "country" | "size" | "customText" | "fontScale">[];
}

export type CartInput = Pick<
  ConfiguratorState,
  "country" | "size" | "powerType" | "customText" | "textSettings" | "uploadedArtwork"
> & { panels?: ConfiguratorPanel[] };

export function buildConfigurationId(state: CartInput): string {
  const parts = [
    state.country,
    state.size,
    state.powerType,
    normalizeText(state.customText),
    state.textSettings.fontScale.toFixed(2),
    state.uploadedArtwork?.reference ?? state.uploadedArtwork?.filename ?? "no-artwork",
    ...(state.panels ?? []).flatMap((panel) => [
      panel.id,
      panel.country,
      panel.size,
      normalizeText(panel.customText),
      panel.fontScale.toFixed(2),
    ]),
  ].join("|");

  // Deterministic, dependency-free hash — identical configs share a cart line,
  // different personalisations stay separate.
  let hash = 5381;
  for (let i = 0; i < parts.length; i += 1) hash = ((hash << 5) + hash + parts.charCodeAt(i)) >>> 0;
  return `pezi-${hash.toString(36)}`;
}

export function buildCartPayload(state: CartInput): CartPayload {
  const text = normalizeText(state.customText);
  const theme = COUNTRY_THEMES[state.country];
  const size = SIZES[state.size];
  const panels = (state.panels ?? []).map(({ id, country, size, customText, fontScale }) => ({
    id,
    country,
    size,
    customText: normalizeText(customText),
    fontScale,
  }));

  const display: { label: string; value: string }[] = [
    { label: "Design", value: theme.label },
    { label: "Size", value: size.label },
    { label: "Power", value: state.powerType === "plug" ? "Plug-in (cable)" : "Battery" },
  ];
  if (text) display.push({ label: "Custom text", value: text.replace(/\n/g, " / ") });
  if (state.uploadedArtwork?.filename) {
    display.push({ label: "Artwork", value: state.uploadedArtwork.filename });
  }

  return {
    configurationId: buildConfigurationId(state),
    size: size.id,
    country: theme.id,
    powerType: state.powerType,
    customText: text,
    fontScale: state.textSettings.fontScale,
    artworkReference: state.uploadedArtwork?.reference ?? null,
    artworkFilename: state.uploadedArtwork?.filename ?? null,
    panels,
    display,
  };
}
