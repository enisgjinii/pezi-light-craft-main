/**
 * Central country / sign design system.
 * Every colour used by the 3D scene and the UI swatches comes from here so the
 * client can adjust the palettes after review without touching components.
 * Day/Night ambience never swaps these colours — it only changes scene lighting.
 */
export type CountryId = "germany" | "netherlands" | "switzerland";

export interface CountryTheme {
  id: CountryId;
  label: string;
  /** Sign face / background colour */
  face: string;
  /** Frame / border colour */
  frame: string;
  /** Lettering colour */
  lettering: string;
  /** Secondary accent (inner keyline) */
  accent: string;
  /** Colour the panel emits when the light is switched on */
  emissive: string;
  /** Emissive strength multiplier (0..1 relative scale) */
  emissiveIntensity: number;
}

export const COUNTRY_THEMES: Record<CountryId, CountryTheme> = {
  germany: {
    id: "germany",
    label: "Germany",
    // Client brief: yellow / black. Previous cream + clay tokens were UI leftovers.
    face: "#f5c400",
    frame: "#161616",
    lettering: "#161616",
    accent: "#161616",
    emissive: "#ffe566",
    emissiveIntensity: 1,
  },
  netherlands: {
    id: "netherlands",
    label: "Netherlands",
    face: "#1a4fd6",
    frame: "#ffffff",
    lettering: "#ffffff",
    accent: "#ffffff",
    emissive: "#5b8bff",
    emissiveIntensity: 0.95,
  },
  switzerland: {
    id: "switzerland",
    label: "Switzerland",
    face: "#111111",
    frame: "#ffffff",
    lettering: "#ffffff",
    accent: "#ffffff",
    emissive: "#e8e8e8",
    emissiveIntensity: 0.85,
  },
};

export const COUNTRY_ORDER: CountryId[] = ["germany", "netherlands", "switzerland"];

export const getCountryTheme = (id: CountryId): CountryTheme => COUNTRY_THEMES[id];
