import type { CountryId } from "./countryThemes";
import type { PowerType } from "./product";
import type { SizeId } from "./sizes";

export type InspirationId = "golfe" | "pile" | "export" | "mega";

export interface InspirationPanel {
  customText: string;
  size: SizeId;
  country: CountryId;
}

export interface InspirationPreset {
  id: InspirationId;
  panels: InspirationPanel[];
  powerType: PowerType;
}

/** Named PEZI compositions shown above the lamp stack. */
export const INSPIRATION_PRESETS: InspirationPreset[] = [
  {
    id: "golfe",
    powerType: "plug",
    panels: [
      { customText: "RAMATUELLE", size: "s25", country: "france" },
      { customText: "PAMPELONNE", size: "s25", country: "france" },
      { customText: "SAINTE-MAXIME", size: "s35", country: "france" },
    ],
  },
  {
    id: "pile",
    powerType: "battery",
    panels: [
      { customText: "GRIMAUD", size: "s25", country: "france" },
      { customText: "GASSIN", size: "s25", country: "france" },
      { customText: "COGOLIN", size: "s25", country: "france" },
      { customText: "RAMATUELLE", size: "s35", country: "france" },
    ],
  },
  {
    id: "export",
    powerType: "plug",
    panels: [
      { customText: "BERLIN", size: "s25", country: "germany" },
      { customText: "AMSTERDAM", size: "s25", country: "netherlands" },
      { customText: "GENÈVE", size: "s35", country: "switzerland" },
    ],
  },
  {
    id: "mega",
    powerType: "plug",
    panels: [{ customText: "SAINT-TROPEZ", size: "s120", country: "france" }],
  },
];

export const DEFAULT_INSPIRATION_ID: InspirationId = "golfe";

export function getInspiration(id: InspirationId): InspirationPreset {
  const preset = INSPIRATION_PRESETS.find((item) => item.id === id);
  if (!preset) throw new Error(`Unknown inspiration: ${id}`);
  return preset;
}
