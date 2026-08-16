import * as THREE from "three";
import type { CountryTheme } from "@/config/countryThemes";
import { layoutText } from "./textLayout";

export interface SignTextureOptions {
  theme: CountryTheme;
  text: string;
  fontScale: number;
  aspect: number;
  artwork: HTMLImageElement | null;
  /** Renders the emissive mask instead of the visible face */
  emissiveMask?: boolean;
}

const BASE_WIDTH = 1024;

/**
 * Draws the sign face into a canvas: background, keyline, optional artwork
 * (aspect-preserving contain fit inside the printable area) and multiline text.
 * Callers reuse and dispose the returned texture — this never runs per frame.
 */
export function drawSignFace(
  canvas: HTMLCanvasElement,
  { theme, text, fontScale, aspect, artwork, emissiveMask = false }: SignTextureOptions,
): void {
  const width = BASE_WIDTH;
  const height = Math.round(BASE_WIDTH / aspect);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = emissiveMask ? "#ffffff" : theme.face;
  ctx.fillRect(0, 0, width, height);

  const pad = width * 0.045;
  // Inner keyline accent
  ctx.strokeStyle = emissiveMask ? "#070707" : theme.accent;
  ctx.lineWidth = width * 0.012;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  const areaX = pad * 2;
  const areaY = pad * 2;
  const areaW = width - pad * 4;
  const areaH = height - pad * 4;

  if (artwork && artwork.width > 0) {
    const scale = Math.min(areaW / artwork.width, areaH / artwork.height);
    const w = artwork.width * scale;
    const h = artwork.height * scale;
    ctx.globalAlpha = emissiveMask ? 0.18 : 1;
    ctx.drawImage(artwork, areaX + (areaW - w) / 2, areaY + (areaH - h) / 2, w, h);
    ctx.globalAlpha = 1;
  }

  const trimmed = text.trim();
  if (!trimmed) return;

  // Text occupies the lower portion when artwork is present, otherwise the box.
  const textBoxH = artwork ? areaH * 0.3 : areaH;
  const textBoxY = artwork ? areaY + areaH - textBoxH : areaY;

  const { lines, fontSize } = layoutText({
    text,
    boxWidth: areaW,
    boxHeight: textBoxH,
    fontScale,
  });
  if (!lines.length || fontSize <= 0) return;

  ctx.fillStyle = emissiveMask ? "#000000" : theme.lettering;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${fontSize}px "Helvetica Neue", Helvetica, Arial, sans-serif`;

  const lineHeight = fontSize * 1.22;
  const blockHeight = lines.length * lineHeight;
  let y = textBoxY + (textBoxH - blockHeight) / 2 + lineHeight / 2;
  for (const line of lines) {
    ctx.fillText(line, areaX + areaW / 2, y, areaW);
    y += lineHeight;
  }
}

export function createSignTexture(options: SignTextureOptions): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  drawSignFace(canvas, options);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
