import * as THREE from "three";

/**
 * Sign graphics are authored in sRGB (Canvas 2D hex fill). The renderer must
 * decode them as sRGB and output sRGB. Do not "fix" a wrong colour space by
 * picking compensatory HEX in countryThemes.ts.
 *
 * Neutral tone-mapping keeps country identity closer than ACES Filmic, which
 * shifts yellow toward white and makes saturated blue look neon.
 */
export const SIGN_TEXTURE_COLOR_SPACE = THREE.SRGBColorSpace;
export const RENDERER_OUTPUT_COLOR_SPACE = THREE.SRGBColorSpace;

/** Neutral albedo multiplier so the CanvasTexture carries the palette. */
export const SIGN_FACE_ALBEDO_MULTIPLIER = "#ffffff";
export const NO_EMISSIVE_COLOR = "#000000";

export function applyConfiguratorColorManagement(gl: THREE.WebGLRenderer): void {
  gl.outputColorSpace = RENDERER_OUTPUT_COLOR_SPACE;
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.toneMappingExposure = 1;
}
