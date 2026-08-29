/**
 * Customer-facing sizes and the internal model mapping.
 *
 * The three supplied binary STLs were measured and converted to GLB with
 * scripts/convert-stl-to-glb.mjs. Source bounds are retained here as an audit
 * trail (millimetres, X/Y/Z); commercial labels are never derived from them.
 */
export type SizeId = "s25" | "s35" | "s120";

export interface SizeOption {
  id: SizeId;
  /** Customer-facing label defined by the client */
  label: string;
  /** Nominal customer-facing width in centimetres */
  widthCm: number;
  /** Commercial face size shown to customers (W × H × D, centimetres). */
  faceCm: { width: number; height: number; depth: number };
  /** Internal source model identifier */
  modelKey: "pezi250x80x60" | "modelisateur320mm" | "modelisateur1m";
  /** Optimised web asset converted from the supplied STL source. */
  modelUrl: string;
  /** Measured source bounds in millimetres, before display normalization. */
  sourceBoundsMm: { width: number; height: number; depth: number };
  /** Source model face aspect ratio after Y is rotated into display width. */
  aspect: number;
}

export const SIZES: Record<SizeId, SizeOption> = {
  s25: {
    id: "s25",
    label: "25 cm",
    widthCm: 25,
    faceCm: { width: 25, height: 8, depth: 6 },
    modelKey: "pezi250x80x60",
    modelUrl: "/models/pezi-250x80x60.glb",
    sourceBoundsMm: { width: 80, height: 250, depth: 60 },
    aspect: 25 / 8,
  },
  s35: {
    id: "s35",
    label: "30 cm",
    widthCm: 30,
    faceCm: { width: 30, height: 10, depth: 10 },
    modelKey: "modelisateur320mm",
    modelUrl: "/models/modelisateur320mm.glb",
    sourceBoundsMm: { width: 90, height: 320, depth: 50 },
    aspect: 30 / 10,
  },
  s120: {
    id: "s120",
    label: "120 cm",
    widthCm: 120,
    faceCm: { width: 100, height: 45, depth: 45 },
    modelKey: "modelisateur1m",
    modelUrl: "/models/modelisateur1m.glb",
    sourceBoundsMm: { width: 450, height: 1000, depth: 450 },
    aspect: 1000 / 450,
  },
};

/**
 * Commercial sizes, smallest first. This is presentation order only.
 *
 * Every lamp in a stack chooses its size independently and all three stay
 * selectable regardless of its neighbours (client decision, August 2026). An
 * earlier build constrained neighbours so a lamp could never sit on a smaller
 * one; that rule made a size vanish from the picker as soon as a second lamp
 * was added, so it was dropped from the UI, the Zod schema and the PHP plugin
 * together. Reinstating it needs all four in sync.
 */
export const SIZE_ORDER: SizeId[] = ["s25", "s35", "s120"];

/** Scene units per centimetre — keeps all three variants proportional. */
export const SCENE_UNITS_PER_CM = 0.02;

export interface SignDimensions {
  width: number;
  height: number;
  depth: number;
}

export function getSignDimensions(size: SizeOption): SignDimensions {
  // Large formats are capped in scene units so framing stays comfortable while
  // relative proportions between the three variants are preserved.
  const width = Math.min(size.faceCm.width, 60) * SCENE_UNITS_PER_CM * 2.2;
  return {
    width,
    height: width * (size.faceCm.height / size.faceCm.width),
    depth: width * (size.faceCm.depth / size.faceCm.width),
  };
}

/** Physical size for the panel card footer (W × H × D). */
export function formatFaceSizeCm(size: SizeOption, locale = "fr-FR"): string {
  const format = (value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
  const { width, height, depth } = size.faceCm;
  return `${format(width)} × ${format(height)} × ${format(depth)} cm`;
}
