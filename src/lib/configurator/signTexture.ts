import * as THREE from "three";
import type { CountryTheme } from "@/config/countryThemes";
import { SIGN_TEXTURE_COLOR_SPACE } from "./colorPipeline";
import { layoutText } from "./textLayout";

export interface SignTextureOptions {
  theme: CountryTheme;
  text: string;
  fontScale: number;
  aspect: number;
  artwork: HTMLImageElement | null;
}

const BASE_WIDTH = 1024;

export interface SignFaceLayout {
  printable: { x: number; y: number; w: number; h: number };
  border: {
    color: string;
    inset: number;
    strokeWidth: number;
    radius: number;
  } | null;
}

/**
 * Printable area and optional EB10-style inset band.
 * Thickness is keyed to the shorter canvas edge so 25 / 35 / 120 cm stay proportional.
 */
export function getSignFaceLayout(
  width: number,
  height: number,
  theme: Pick<CountryTheme, "faceBorder">,
): SignFaceLayout {
  if (theme.faceBorder) {
    const minDim = Math.min(width, height);
    const inset = minDim * 0.05;
    const strokeWidth = minDim * 0.11;
    const innerPad = minDim * 0.075;
    const radius = minDim * 0.16;
    const total = inset + strokeWidth + innerPad;
    return {
      printable: {
        x: total,
        y: total,
        w: Math.max(1, width - total * 2),
        h: Math.max(1, height - total * 2),
      },
      border: { color: theme.faceBorder, inset, strokeWidth, radius },
    };
  }
  const pad = width * 0.045;
  return {
    printable: { x: pad * 2, y: pad * 2, w: width - pad * 4, h: height - pad * 4 },
    border: null,
  };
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
  const width = BASE_WIDTH;
  const height = Math.round(BASE_WIDTH / aspect);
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
  const textBoxH = artwork ? areaH * 0.3 : areaH;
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
  ctx.font = `600 ${fontSize}px "Helvetica Neue", Helvetica, Arial, sans-serif`;

  const lineHeight = fontSize * 1.22;
  const blockHeight = lines.length * lineHeight;
  let y = textBoxY + (textBoxH - blockHeight) / 2 + lineHeight / 2;
  for (const line of lines) {
    ctx.fillText(line, areaX + areaW / 2, y);
    y += lineHeight;
  }
}

export function createSignTexture(options: SignTextureOptions): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  drawSignFace(canvas, options);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = SIGN_TEXTURE_COLOR_SPACE;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
