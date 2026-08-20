/**
 * Physical-ish lamp behaviour for the PEZI configurator preview.
 *
 * Internal illumination follows Light ON/OFF. Day/Night only changes the room
 * (hemisphere, key, ground). Neutral tone mapping stays in colorPipeline.ts —
 * do not compensate here with ACES or a second palette.
 */

export const EMISSIVE_MASK_COLORS = {
  /** Diffuser glow (modulated by theme.emissive on the material). */
  glow: "#ffffff",
  /** Black ink stays opaque — no emission through lettering. */
  opaqueInk: "#000000",
  /** Light lettering (NL/CH white) emits a little so it does not hole-punch. */
  lightLettering: "#3d3d3d",
  /** France red band stays a print, not a neon tube. */
  borderBlock: "#121212",
} as const;

/** Face acrylic vs white housing plastic. */
export const LAMP_MATERIAL = {
  faceRoughness: 0.46,
  faceMetalness: 0,
  faceClearcoat: 0.16,
  faceClearcoatRoughness: 0.58,
  /** Acrylic-ish IOR; used without transmission so lettering stays sharp. */
  faceIor: 1.49,
  housingRoughness: 0.86,
  housingMetalness: 0,
  housingSpecular: 0.22,
} as const;

/**
 * Same lamp output in day and night, plus a small night contrast lift because
 * the renderer has no auto-exposure. Night must not go neon; day ON must still
 * read as a lit lightbox on a bright table.
 */
export function faceEmissiveIntensity(
  lightEnabled: boolean,
  night: boolean,
  themeIntensity: number,
): number {
  if (!lightEnabled) return 0;
  return (night ? 0.38 : 0.22) * themeIntensity;
}

/** Soft leak into the white (or black) housing — never as bright as the face. */
export function housingLightLeak(lightEnabled: boolean, night: boolean): number {
  if (!lightEnabled) return 0;
  return night ? 0.038 : 0.014;
}

export type LampFillKind = "area" | "interior";

/**
 * Per-face fill. Area lights the room/table from the glowing panel.
 * Interior is a point inside the box so sides catch a little spill.
 */
export function lampFillIntensity(
  lightEnabled: boolean,
  night: boolean,
  kind: LampFillKind,
  themeIntensity = 1,
): number {
  if (!lightEnabled) return 0;
  const base = kind === "area" ? (night ? 0.36 : 0.13) : night ? 0.08 : 0.028;
  return base * themeIntensity;
}

export function roomHemisphere(night: boolean) {
  return night
    ? { color: "#4a5568", groundColor: "#1e1914", intensity: 0.24 }
    : { color: "#ffffff", groundColor: "#fcf9f5", intensity: 1.08 };
}

export function roomKeyLight(night: boolean) {
  return night
    ? { color: "#c5d0e0", intensity: 0.09, shadowIntensity: 0.2 }
    : { color: "#fffdfb", intensity: 0.18, shadowIntensity: 0 };
}

export function roomRimLight(night: boolean) {
  return night ? { color: "#8fa0b8", intensity: 0.045 } : { color: "#ffffff", intensity: 0.42 };
}

export function stageSurface(night: boolean) {
  return {
    background: night ? "#101014" : "#fcf9f5",
    ground: night ? "#2b2621" : "#fcf9f5",
  };
}

export function contactShadowOpacity(night: boolean, lightEnabled: boolean): number {
  if (!night) return 0;
  if (lightEnabled) return 0.18;
  return 0.4;
}

export function hexLuminance(hex: string): number {
  const value = hex.startsWith("#") ? hex.slice(1) : hex;
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
