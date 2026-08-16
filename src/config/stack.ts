/**
 * Modular stack product configuration.
 * Formats, cosmetic styles, presets and the pricing rules that drive the
 * itemised order summary. All commercial values live here.
 */
export type FormatId = "medium" | "large" | "mega";
export type StyleId = "a" | "b";
export type PowerId = "battery" | "plug";
export type BackgroundMode = "day" | "night";

export interface FormatOption {
  id: FormatId;
  label: string;
  hint: string;
  /** Panel width in scene units */
  width: number;
  /** Panel height in scene units */
  height: number;
  /** Price multiplier applied to the panel base price */
  multiplier: number;
}

export const FORMATS: Record<FormatId, FormatOption> = {
  medium: { id: "medium", label: "Medium", hint: "40 cm", width: 1.6, height: 0.3, multiplier: 1 },
  large: { id: "large", label: "Large", hint: "60 cm", width: 2.1, height: 0.38, multiplier: 1.5 },
  mega: { id: "mega", label: "Mega", hint: "90 cm", width: 2.7, height: 0.48, multiplier: 2.2 },
};

export const FORMAT_ORDER: FormatId[] = ["medium", "large", "mega"];

export interface StyleOption {
  id: StyleId;
  label: string;
  /** Panel face colour */
  face: string;
  /** Border / edge colour */
  border: string;
  /** Lettering colour */
  lettering: string;
  /** Colour emitted when the lamp is switched on */
  emissive: string;
}

export const STYLES: Record<StyleId, StyleOption> = {
  a: {
    id: "a",
    label: "Style A",
    face: "#0f6b3f",
    border: "#f4f4f0",
    lettering: "#f8f8f4",
    emissive: "#7dffc0",
  },
  b: {
    id: "b",
    label: "Style B",
    face: "#111318",
    border: "#f0b429",
    lettering: "#ffd36b",
    emissive: "#ffb347",
  },
};

export const STYLE_ORDER: StyleId[] = ["a", "b"];

export const POWER_SOURCES: { id: PowerId; label: string; hint: string; price: number }[] = [
  { id: "battery", label: "Portable", hint: "Rechargeable, cordless", price: 24 },
  { id: "plug", label: "Plug-in", hint: "Mains cable included", price: 12 },
];

/** Personalisation + stack limits. */
export const STACK_LIMITS = {
  maxCharacters: 22,
  maxPanels: 6,
  minPanels: 1,
};

/** Pricing rules — base per panel, multiplied by the format multiplier. */
export const PRICING = {
  currency: "EUR",
  panelBase: 45,
  /** Mounting pole + base plate, charged once */
  frame: 39,
  taxRate: 0.2,
};

export interface PresetPanel {
  text: string;
  format: FormatId;
  style: StyleId;
}

export interface Preset {
  id: string;
  label: string;
  description: string;
  panels: PresetPanel[];
  power: PowerId;
}

export const PRESETS: Preset[] = [
  {
    id: "boulevard",
    label: "Boulevard",
    description: "Three-panel street corner",
    power: "plug",
    panels: [
      { text: "BOULEVARD", format: "large", style: "a" },
      { text: "SAINT-GERMAIN", format: "medium", style: "a" },
      { text: "PARIS VI", format: "medium", style: "a" },
    ],
  },
  {
    id: "diner",
    label: "Night Diner",
    description: "Amber two-stack",
    power: "plug",
    panels: [
      { text: "OPEN 24H", format: "mega", style: "b" },
      { text: "DINER", format: "large", style: "b" },
    ],
  },
  {
    id: "studio",
    label: "Studio",
    description: "Single mega panel",
    power: "battery",
    panels: [{ text: "STUDIO", format: "mega", style: "b" }],
  },
  {
    id: "family",
    label: "Family",
    description: "Four compact panels",
    power: "battery",
    panels: [
      { text: "THE MILLERS", format: "large", style: "a" },
      { text: "EST. 2014", format: "medium", style: "a" },
      { text: "12 OAK LANE", format: "medium", style: "b" },
      { text: "WELCOME", format: "medium", style: "b" },
    ],
  },
];

/** Physical stacking constants shared by the 3D scene. */
export const STACK_GEOMETRY = {
  depth: 0.14,
  gap: 0.09,
  poleRadius: 0.05,
  baseHeight: 0.12,
  groundClearance: 0.55,
};
