import * as THREE from "three";
import type { StyleOption } from "@/config/stack";
import { layoutText } from "@/lib/configurator/textLayout";

export interface PanelTextureOptions {
  style: StyleOption;
  text: string;
  /** Panel aspect ratio (width : height) */
  aspect: number;
  /** Draw the emissive mask instead of the visible face */
  emissiveMask?: boolean;
}

const BASE_WIDTH = 1024;

export function drawPanelFace(
  canvas: HTMLCanvasElement,
  { style, text, aspect, emissiveMask = false }: PanelTextureOptions,
): void {
  const width = BASE_WIDTH;
  const height = Math.max(64, Math.round(BASE_WIDTH / aspect));
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = emissiveMask ? "#000000" : style.face;
  ctx.fillRect(0, 0, width, height);

  const pad = height * 0.1;
  ctx.strokeStyle = emissiveMask ? "#1a1a1a" : style.border;
  ctx.lineWidth = height * 0.055;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  const trimmed = text.trim();
  if (!trimmed) return;

  const areaW = width - pad * 5;
  const areaH = height - pad * 5;
  const { lines, fontSize } = layoutText({
    text: trimmed.toUpperCase(),
    boxWidth: areaW,
    boxHeight: areaH,
    fontScale: 1,
  });
  if (!lines.length || fontSize <= 0) return;

  ctx.fillStyle = emissiveMask ? "#ffffff" : style.lettering;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${fontSize}px "Helvetica Neue", Helvetica, Arial, sans-serif`;

  const lineHeight = fontSize * 1.15;
  let y = height / 2 - ((lines.length - 1) * lineHeight) / 2;
  for (const line of lines) {
    ctx.fillText(line, width / 2, y, areaW);
    y += lineHeight;
  }
}

export function createPanelTexture(options: PanelTextureOptions): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  drawPanelFace(canvas, options);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
