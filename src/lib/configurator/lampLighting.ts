/**
 * Physical-ish lamp behaviour for the PEZI configurator preview.
 *
 * Day: studio rect fill on faces. Night: emissive diffuser only — no point or
 * area lights (they stack into a frontal hotspot). Floor pool is visual only.
 */

export const EMISSIVE_MASK_COLORS = {
  /** Diffuser glow (modulated by theme.emissive on the material). */
  glow: "#ffffff",
  /** Black ink stays opaque — no emission through lettering. */
  opaqueInk: "#000000",
  /** Light lettering (NL/CH white) emits a little so it does not hole-punch. */
  lightLettering: "#3d3d3d",
} as const;

/**
 * Weak albedo emission so printed inks keep their hue when the lamp is off.
 * The night value carries more of the load because the room rig drops to a
 * fraction of its daylight intensity; below roughly 0.4 the France red band
 * and the CH / ES rings crush to black against the unlit face.
 */
export function printedFaceLift(lightEnabled: boolean, night: boolean): number {
  if (lightEnabled) return 0;
  return night ? 0.45 : 0.2;
}

/** Face acrylic vs white housing plastic. */
export const LAMP_MATERIAL = {
  faceRoughness: 0.46,
  faceMetalness: 0,
  faceClearcoat: 0.16,
  faceClearcoatRoughness: 0.58,
  faceIor: 1.49,
  housingRoughness: 0.86,
  housingMetalness: 0,
  housingSpecular: 0.22,
} as const;

/** Night glow comes from the diffuser material — not scene lamps. */
export function faceEmissiveIntensity(
  lightEnabled: boolean,
  night: boolean,
  themeIntensity: number,
): number {
  if (!lightEnabled) return 0;
  return (night ? 1.12 : 0.22) * themeIntensity;
}

/** Soft leak into the housing so edges read against black. */
export function housingLightLeak(lightEnabled: boolean, night: boolean): number {
  if (!lightEnabled) return 0;
  return night ? 0.038 : 0.014;
}

export type LampFillKind = "area" | "interior";

/** Rect/interior fill — day only. Night uses emissive, not physical fill. */
export function lampFillIntensity(
  lightEnabled: boolean,
  night: boolean,
  kind: LampFillKind,
  themeIntensity = 1,
): number {
  if (!lightEnabled || night) return 0;
  const base = kind === "area" ? 0.13 : 0.028;
  return base * themeIntensity;
}

export function faceCastIntensity(
  _lightEnabled: boolean,
  night: boolean,
  _themeIntensity: number,
  _advancedLighting: boolean,
): number {
  return 0;
}

export function floorCastIntensity(
  _lightEnabled: boolean,
  night: boolean,
  _themeIntensity: number,
): number {
  return 0;
}

export function roomHemisphere(night: boolean) {
  if (night) return { color: "#ffffff", groundColor: "#1a1816", intensity: 0.32 };
  return { color: "#ffffff", groundColor: "#fcf9f5", intensity: 1.25 };
}

export function roomKeyLight(night: boolean) {
  if (night) return { color: "#fff4e8", intensity: 0.1, shadowIntensity: 0 };
  return { color: "#fffdfb", intensity: 0.32, shadowIntensity: 0 };
}

export function roomRimLight(night: boolean) {
  if (night) return { color: "#ffffff", intensity: 0.12 };
  return { color: "#ffffff", intensity: 0.55 };
}

export function roomAmbient(night: boolean, lightEnabled: boolean) {
  // Keep enough fill that printed colours (red/white rings, lettering) stay true
  // when the lamp is off — never crush the albedo to black.
  if (!night) return lightEnabled ? 0.62 : 1.05;
  return lightEnabled ? 0.18 : 0.72;
}

export function roomFillLight(night: boolean) {
  return night ? 0.12 : 0.22;
}

export function useStudioRig(night: boolean, lightEnabled: boolean) {
  // Keep a soft studio fill whenever the lamp is off so country colours remain
  // readable. Night + lamp on still relies on emissive glow first.
  return !night || !lightEnabled;
}

/** Physical face fill — day / desktop only. */
export function useFaceAreaLight(advancedLighting: boolean, night: boolean) {
  return advancedLighting && !night;
}

export function useNightBloom(night: boolean, lightEnabled: boolean) {
  return night && lightEnabled;
}

export function nightBloomSettings() {
  return {
    intensity: 0.09,
    luminanceThreshold: 0.9,
    luminanceSmoothing: 0.22,
  };
}

export function stageSurface(night: boolean) {
  return {
    background: night ? "#000000" : "#fcf9f5",
    ground: night ? "#000000" : "#fcf9f5",
  };
}

export function contactShadowOpacity(_night: boolean, _lightEnabled: boolean): number {
  return 0;
}

export function floorSpillOpacity(night: boolean, lightEnabled: boolean): number {
  if (!night || !lightEnabled) return 0;
  return 0.38;
}

export function hexLuminance(hex: string): number {
  const value = hex.startsWith("#") ? hex.slice(1) : hex;
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
