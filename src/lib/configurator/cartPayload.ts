import { COUNTRY_THEMES } from "@/config/countryThemes";
import { SIZES } from "@/config/sizes";
import { CONFIGURATION_VERSION } from "./schema";
import type { ConfiguratorState, ConfiguratorPanel } from "@/store/configurator";
import { normalizeText } from "./textLayout";
import type { ConfigurationPayload } from "./schema";
import { catalogPowerLabel } from "./powerSupply";

export interface CartDisplayRow {
  key: "power" | "artwork";
  value: string;
}

export interface CartPayload {
  /** Unique per personalisation so two different configs never merge in cart */
  configurationId: string;
  version: typeof CONFIGURATION_VERSION;
  powerType: ConfigurationPayload["powerType"];
  artworkReference: string | null;
  artworkFilename: string | null;
  /** Human readable global rows (power + artwork). Panel rows live in `panels`. */
  display: CartDisplayRow[];
  panels: Pick<ConfiguratorPanel, "id" | "country" | "size" | "customText" | "fontScale">[];
}

export type CartInput = Pick<
  ConfiguratorState,
  "country" | "size" | "powerType" | "customText" | "textSettings" | "uploadedArtwork"
> & { panels?: ConfiguratorPanel[] };

function serializeParts(state: CartInput): string {
  const panels = state.panels ?? [];
  return [
    String(CONFIGURATION_VERSION),
    state.powerType,
    state.uploadedArtwork?.reference ?? state.uploadedArtwork?.filename ?? "no-artwork",
    ...panels.flatMap((panel, index) => [
      String(index),
      panel.country,
      panel.size,
      normalizeText(panel.customText),
      panel.fontScale.toFixed(2),
    ]),
  ].join("|");
}

/** Deterministic djb2 — identical configs share an id, different ones stay separate. */
export function hashPersonalization(parts: string): string {
  let hash = 5381;
  for (let i = 0; i < parts.length; i += 1) hash = ((hash << 5) + hash + parts.charCodeAt(i)) >>> 0;
  return `pezi-${hash.toString(36)}`;
}

export function buildConfigurationId(state: CartInput): string {
  return hashPersonalization(serializeParts(state));
}

export function buildCartPayload(state: CartInput): CartPayload {
  const panels = (state.panels ?? []).map(({ id, country, size, customText, fontScale }) => ({
    id,
    country,
    size,
    customText: normalizeText(customText),
    fontScale,
  }));

  const display: CartDisplayRow[] = [{ key: "power", value: catalogPowerLabel(state.powerType) }];
  if (state.uploadedArtwork?.filename) {
    display.push({ key: "artwork", value: state.uploadedArtwork.filename });
  }

  return {
    configurationId: buildConfigurationId(state),
    version: CONFIGURATION_VERSION,
    powerType: state.powerType,
    artworkReference: state.uploadedArtwork?.reference ?? null,
    artworkFilename: state.uploadedArtwork?.filename ?? null,
    panels,
    display,
  };
}

export function toConfigurationPayload(state: CartInput): ConfigurationPayload {
  const payload = buildCartPayload(state);
  return {
    version: CONFIGURATION_VERSION,
    powerType: payload.powerType,
    artworkReference: payload.artworkReference,
    artworkFilename: payload.artworkFilename,
    configurationId: payload.configurationId,
    panels: payload.panels,
  };
}

export function panelSummaryLine(panel: CartPayload["panels"][number]): string {
  const theme = COUNTRY_THEMES[panel.country];
  const size = SIZES[panel.size];
  const text = panel.customText.replace(/\n/g, " / ").trim();
  return `${size.label} · ${theme.label}${text ? ` · ${text}` : ""}`;
}
