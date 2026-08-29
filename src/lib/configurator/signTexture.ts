import * as THREE from "three";
import type { CountryTheme } from "@/config/countryThemes";
import { SIGN_TEXTURE_COLOR_SPACE } from "./colorPipeline";
import { EMISSIVE_MASK_COLORS, hexLuminance } from "./lampLighting";
import { layoutText, SIGN_LINE_HEIGHT_RATIO, signTextFont } from "./textLayout";
import {
  ARTWORK_TEXT_HEIGHT_RATIO,
  SIGN_FACE_TEXTURE_WIDTH,
  getSignFaceLayout,
  type SignFaceLayout,
} from "./signFace";

export { ARTWORK_TEXT_HEIGHT_RATIO, SIGN_FACE_TEXTURE_WIDTH, getSignFaceLayout };
export type { SignFaceLayout };

export interface SignTextureOptions {
  theme: CountryTheme;
  text: string;
  fontScale: number;
  aspect: number;
  artwork: HTMLImageElement | null;
}

function strokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, radius);
  } else {
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
  ctx.stroke();
}

function paintFaceBorder(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  border: NonNullable<SignFaceLayout["border"]>,
): void {
  const half = border.strokeWidth / 2;
  ctx.save();
  ctx.strokeStyle = border.color;
  ctx.lineWidth = border.strokeWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "butt";
  strokeRoundRect(
    ctx,
    border.inset + half,
    border.inset + half,
    width - (border.inset + half) * 2,
    height - (border.inset + half) * 2,
    Math.max(0, border.radius - half),
  );
  ctx.restore();
}

/**
 * Draws the sign face into a canvas: background, keyline or inset face band,
 * optional artwork (aspect-preserving contain fit inside the printable area)
 * and multiline text.
 * Always uses the country theme palette — day/night never swap these colours.
 * Callers reuse and dispose the returned texture — this never runs per frame.
 */
export function drawSignFace(
  canvas: HTMLCanvasElement,
  { theme, text, fontScale, aspect, artwork }: SignTextureOptions,
): void {
  const width = SIGN_FACE_TEXTURE_WIDTH;
  const height = Math.round(SIGN_FACE_TEXTURE_WIDTH / aspect);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);
  // Canvas 2D hex is sRGB. Matching texture.colorSpace must stay sRGB.
  ctx.fillStyle = theme.face;
  ctx.fillRect(0, 0, width, height);

  const layout = getSignFaceLayout(width, height, theme);
  const { x: areaX, y: areaY, w: areaW, h: areaH } = layout.printable;

  if (layout.border) {
    paintFaceBorder(ctx, width, height, layout.border);
  } else {
    const pad = width * 0.045;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = width * 0.012;
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
  }

  if (artwork && artwork.width > 0) {
    const scale = Math.min(areaW / artwork.width, areaH / artwork.height);
    const w = artwork.width * scale;
    const h = artwork.height * scale;
    ctx.drawImage(artwork, areaX + (areaW - w) / 2, areaY + (areaH - h) / 2, w, h);
  }

  const trimmed = text.trim();
  if (!trimmed) return;

  // Text occupies the lower portion when artwork is present, otherwise the box.
  const textBoxH = artwork ? areaH * ARTWORK_TEXT_HEIGHT_RATIO : areaH;
  const textBoxY = artwork ? areaY + areaH - textBoxH : areaY;

  const { lines, fontSize } = layoutText({
    text,
    boxWidth: areaW,
    boxHeight: textBoxH,
    fontScale,
  });
  if (!lines.length || fontSize <= 0) return;

  ctx.fillStyle = theme.lettering;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = signTextFont(fontSize);

  const lineHeight = fontSize * SIGN_LINE_HEIGHT_RATIO;
  const blockHeight = lines.length * lineHeight;
  let y = textBoxY + (textBoxH - blockHeight) / 2 + lineHeight / 2;
  for (const line of lines) {
    ctx.fillText(line, areaX + areaW / 2, y);
    y += lineHeight;
  }
}

/** White diffuser glow; lettering stays opaque. Borders keep a dim tint of their
 * true colour so red/white rings never crush to black under low fill. */
export function toEmissiveMaskTheme(theme: CountryTheme): CountryTheme {
  const lightLettering = hexLuminance(theme.lettering) > 140;
  return {
    ...theme,
    face: EMISSIVE_MASK_COLORS.glow,
    lettering: lightLettering
      ? EMISSIVE_MASK_COLORS.lightLettering
      : EMISSIVE_MASK_COLORS.opaqueInk,
    accent: EMISSIVE_MASK_COLORS.opaqueInk,
    faceBorder: theme.faceBorder ? dimBorderForEmissiveMask(theme.faceBorder) : null,
    emissive: EMISSIVE_MASK_COLORS.glow,
  };
}

/**
 * Softens a face-border hex for the emissive mask so the band reads as a
 * backlit print rather than a neon tube.
 *
 * All three channels are scaled by the same factor, which is what keeps the
 * hue. An earlier version raised each channel to a shared floor: on France's
 * #c81018 that lifted green and blue far more than red, so the band lost its
 * chroma and rendered as near-black once the room went dark. Inks that are
 * already darker than the target peak are left untouched, so the black rings
 * on DE / CH / ES still block the light completely.
 */
export const BORDER_EMISSIVE_PEAK = 170;

export function dimBorderForEmissiveMask(hex: string): string {
  const value = hex.startsWith("#") ? hex.slice(1) : hex;
  const channels = [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
  if (channels.some((channel) => Number.isNaN(channel))) return hex;

  const peak = Math.max(...channels);
  if (peak <= BORDER_EMISSIVE_PEAK) return hex;

  const scale = BORDER_EMISSIVE_PEAK / peak;
  return `#${channels
    .map((channel) =>
      Math.round(channel * scale)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function textureFromCanvas(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = SIGN_TEXTURE_COLOR_SPACE;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export function createSignTexture(options: SignTextureOptions): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  drawSignFace(canvas, options);
  return textureFromCanvas(canvas);
}

export interface SignFaceMaps {
  albedo: THREE.CanvasTexture;
  emissiveMask: THREE.CanvasTexture;
}

/** Albedo graphics plus a luminance mask so only the diffuser glows. */
export function createSignMaps(options: SignTextureOptions): SignFaceMaps {
  const albedoCanvas = document.createElement("canvas");
  drawSignFace(albedoCanvas, options);
  const maskCanvas = document.createElement("canvas");
  drawSignFace(maskCanvas, {
    ...options,
    theme: toEmissiveMaskTheme(options.theme),
    artwork: null,
  });
  return {
    albedo: textureFromCanvas(albedoCanvas),
    emissiveMask: textureFromCanvas(maskCanvas),
  };
}
