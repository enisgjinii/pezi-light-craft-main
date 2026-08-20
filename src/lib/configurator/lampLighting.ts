/**
 * Physical-ish lamp behaviour for the PEZI configurator preview.
 *
 * Internal illumination follows Light ON/OFF. Day/Night only changes the canvas
 * background — the product keeps the same studio lighting so country colours
 * stay faithful in both modes.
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

/** Same lamp face output in day and night — ambience is background-only. */
export function faceEmissiveIntensity(
  lightEnabled: boolean,
  _night: boolean,
  themeIntensity: number,
): number {
  if (!lightEnabled) return 0;
  return 0.22 * themeIntensity;
}

/** Soft leak into the white (or black) housing — never as bright as the face. */
export function housingLightLeak(lightEnabled: boolean, _night: boolean): number {
  if (!lightEnabled) return 0;
  return 0.014;
}

export type LampFillKind = "area" | "interior";

/** Per-face fill — identical in day and night so the stack reads the same. */
export function lampFillIntensity(
  lightEnabled: boolean,
  _night: boolean,
  kind: LampFillKind,
  themeIntensity = 1,
): number {
  if (!lightEnabled) return 0;
  const base = kind === "area" ? 0.13 : 0.028;
  return base * themeIntensity;
}

/** Flat studio fill — shared by day and night; only the backdrop changes. */
export function roomHemisphere(_night: boolean) {
  return { color: "#ffffff", groundColor: "#fcf9f5", intensity: 1.08 };
}

export function roomKeyLight(_night: boolean) {
  return { color: "#fffdfb", intensity: 0.18, shadowIntensity: 0 };
}

export function roomRimLight(_night: boolean) {
  return { color: "#ffffff", intensity: 0.42 };
}

export function stageSurface(night: boolean) {
  return {
    background: night ? "#101014" : "#fcf9f5",
    ground: night ? "#101014" : "#fcf9f5",
  };
}

export function contactShadowOpacity(_night: boolean, _lightEnabled: boolean): number {
  return 0;
}

export function hexLuminance(hex: string): number {
  const value = hex.startsWith("#") ? hex.slice(1) : hex;
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
